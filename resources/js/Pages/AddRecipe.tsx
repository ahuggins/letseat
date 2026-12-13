import React, { useEffect, useMemo, useState } from "react";
import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import { Head, Link, router } from "@inertiajs/react";
import { PageProps } from "@/types";

const OCR_TARGET_MAX_DIMENSION = 2200;
const OCR_CONTRAST_CLIP_PERCENT = 0.02;

/**
 * Grayscales, auto-contrast-stretches (clips the extreme light/dark tails
 * then rescales the rest across the full 0-255 range), and upscales small
 * photos before OCR. Tesseract reads clean, high-contrast, ~300dpi-ish
 * images far more reliably than a dim/low-contrast phone photo.
 */
function preprocessImageForOcr(dataUrl: string): Promise<string> {
    return new Promise((resolve, reject) => {
        const image = new Image();

        image.onload = () => {
            const scale = Math.min(
                3,
                Math.max(
                    1,
                    OCR_TARGET_MAX_DIMENSION /
                        Math.max(image.width, image.height),
                ),
            );
            const width = Math.round(image.width * scale);
            const height = Math.round(image.height * scale);

            const canvas = document.createElement("canvas");
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext("2d");

            if (!ctx) {
                resolve(dataUrl);
                return;
            }

            ctx.drawImage(image, 0, 0, width, height);

            const imageData = ctx.getImageData(0, 0, width, height);
            const pixels = imageData.data;
            const gray = new Uint8ClampedArray(width * height);

            for (let i = 0, p = 0; i < pixels.length; i += 4, p++) {
                gray[p] = Math.round(
                    0.299 * pixels[i] +
                        0.587 * pixels[i + 1] +
                        0.114 * pixels[i + 2],
                );
            }

            const histogram = new Array(256).fill(0);
            for (let p = 0; p < gray.length; p++) {
                histogram[gray[p]]++;
            }

            const clip = Math.floor(
                gray.length * OCR_CONTRAST_CLIP_PERCENT,
            );
            let low = 0;
            for (let v = 0, seen = 0; v < 256; v++) {
                seen += histogram[v];
                if (seen > clip) {
                    low = v;
                    break;
                }
            }
            let high = 255;
            for (let v = 255, seen = 0; v >= 0; v--) {
                seen += histogram[v];
                if (seen > clip) {
                    high = v;
                    break;
                }
            }
            const range = Math.max(1, high - low);

            for (let i = 0, p = 0; i < pixels.length; i += 4, p++) {
                const stretched =
                    ((gray[p] - low) / range) * 255;
                const value = Math.max(0, Math.min(255, stretched));
                pixels[i] = value;
                pixels[i + 1] = value;
                pixels[i + 2] = value;
            }

            ctx.putImageData(imageData, 0, 0);
            resolve(canvas.toDataURL("image/png"));
        };

        image.onerror = () => reject(new Error("Could not load image"));
        image.src = dataUrl;
    });
}

type ImportedRecipePreview = {
    id: number;
    slug?: string | null;
    name: string;
    site_name?: string | null;
    site_domain?: string | null;
    image?: string | null;
    category?: string | null;
    cuisine?: string | null;
    ingredient_count?: number;
    cook_time?: string | null;
};

export default function AddRecipe({
    auth,
    importedRecipe,
}: PageProps & {
    importedRecipe?: ImportedRecipePreview | null;
}) {
    const [activeTab, setActiveTab] = useState<
        "url" | "manual" | "fields" | "image"
    >("url");
    const [values, setValues] = useState({
        url: "",
        user_id: auth.user.id,
        email: "",
    });
    const [manualUrl, setManualUrl] = useState("");
    const [rawInput, setRawInput] = useState("");
    const [manualFields, setManualFields] = useState({
        name: "",
        source: "",
        category: "",
        cuisine: "",
        ingredients: "",
        directions: "",
        notes: "",
    });
    const [ocrImagePreview, setOcrImagePreview] = useState<string | null>(
        null,
    );
    const [ocrEnhancedPreview, setOcrEnhancedPreview] = useState<
        string | null
    >(null);
    const [ocrText, setOcrText] = useState("");
    const [ocrState, setOcrState] = useState<
        "idle" | "loading" | "done" | "error"
    >("idle");
    const [ocrProgress, setOcrProgress] = useState(0);
    const [ocrNote, setOcrNote] = useState("");
    const [importState, setImportState] = useState<
        "idle" | "importing" | "success" | "error"
    >(importedRecipe ? "success" : "idle");
    const [statusNote, setStatusNote] = useState(
        importedRecipe ? "Recipe imported successfully." : "",
    );
    const [previewState, setPreviewState] = useState<
        "idle" | "loading" | "ready" | "error"
    >(importedRecipe ? "ready" : "idle");
    const [previewNote, setPreviewNote] = useState("");
    const [previewRecipe, setPreviewRecipe] =
        useState<ImportedRecipePreview | null>(importedRecipe ?? null);

    const sourceHost = useMemo(() => {
        try {
            const parsed = new URL(
                (activeTab === "manual" ? manualUrl : values.url).trim(),
            );
            return parsed.hostname.replace(/^www\./, "");
        } catch {
            return "";
        }
    }, [activeTab, values.url, manualUrl]);

    useEffect(() => {
        if (!importedRecipe) {
            return;
        }

        setPreviewRecipe(importedRecipe);
        setPreviewState("ready");
        setPreviewNote("");
    }, [importedRecipe]);

    useEffect(() => {
        const trimmedUrl = values.url.trim();

        if (!trimmedUrl) {
            return;
        }

        try {
            new URL(trimmedUrl);
        } catch {
            setPreviewState("idle");
            setPreviewNote("");
            return;
        }

        const controller = new AbortController();
        const timeoutId = window.setTimeout(async () => {
            setPreviewState("loading");
            setPreviewNote("Fetching preview from source...");

            try {
                const csrf = (
                    document.querySelector(
                        'meta[name="csrf-token"]',
                    ) as HTMLMetaElement | null
                )?.content;

                const response = await fetch("/recipe/preview", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Accept: "application/json",
                        ...(csrf ? { "X-CSRF-TOKEN": csrf } : {}),
                    },
                    body: JSON.stringify({ url: trimmedUrl }),
                    signal: controller.signal,
                });

                if (!response.ok) {
                    const errorData = (await response
                        .json()
                        .catch(() => ({}))) as { message?: string };
                    throw new Error(
                        errorData.message || "Preview request failed",
                    );
                }

                const data = (await response.json()) as {
                    preview?: ImportedRecipePreview;
                };

                setPreviewRecipe(data.preview ?? null);
                setPreviewState(data.preview ? "ready" : "idle");
                setPreviewNote("");
            } catch (error) {
                if (controller.signal.aborted) {
                    return;
                }

                setPreviewRecipe(null);
                setPreviewState("error");
                setPreviewNote(
                    error instanceof Error
                        ? error.message
                        : "Could not fetch preview for this URL. You can still try importing.",
                );
            }
        }, 500);

        return () => {
            controller.abort();
            window.clearTimeout(timeoutId);
        };
    }, [values.url]);

    useEffect(() => {
        if (activeTab !== "manual") {
            return;
        }

        const trimmedUrl = manualUrl.trim();
        const trimmedInput = rawInput.trim();

        if (!trimmedUrl || !trimmedInput) {
            return;
        }

        try {
            new URL(trimmedUrl);
        } catch {
            setPreviewState("idle");
            setPreviewNote("");
            return;
        }

        const controller = new AbortController();
        const timeoutId = window.setTimeout(async () => {
            setPreviewState("loading");
            setPreviewNote("Parsing pasted recipe data...");

            try {
                const csrf = (
                    document.querySelector(
                        'meta[name="csrf-token"]',
                    ) as HTMLMetaElement | null
                )?.content;

                const response = await fetch("/recipe/preview-manual", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Accept: "application/json",
                        ...(csrf ? { "X-CSRF-TOKEN": csrf } : {}),
                    },
                    body: JSON.stringify({
                        url: trimmedUrl,
                        raw_input: trimmedInput,
                    }),
                    signal: controller.signal,
                });

                if (!response.ok) {
                    const errorData = (await response
                        .json()
                        .catch(() => ({}))) as { message?: string };
                    throw new Error(
                        errorData.message || "Preview request failed",
                    );
                }

                const data = (await response.json()) as {
                    preview?: ImportedRecipePreview;
                };

                setPreviewRecipe(data.preview ?? null);
                setPreviewState(data.preview ? "ready" : "idle");
                setPreviewNote("");
            } catch (error) {
                if (controller.signal.aborted) {
                    return;
                }

                setPreviewRecipe(null);
                setPreviewState("error");
                setPreviewNote(
                    error instanceof Error
                        ? error.message
                        : "Could not parse that recipe data. You can still try importing.",
                );
            }
        }, 500);

        return () => {
            controller.abort();
            window.clearTimeout(timeoutId);
        };
    }, [activeTab, manualUrl, rawInput]);

    useEffect(() => {
        if (activeTab !== "fields" && activeTab !== "image") {
            return;
        }

        const trimmedName = manualFields.name.trim();
        const trimmedIngredients = manualFields.ingredients.trim();
        const trimmedDirections = manualFields.directions.trim();

        if (!trimmedName || !trimmedIngredients || !trimmedDirections) {
            return;
        }

        const controller = new AbortController();
        const timeoutId = window.setTimeout(async () => {
            setPreviewState("loading");
            setPreviewNote("Building preview...");

            try {
                const csrf = (
                    document.querySelector(
                        'meta[name="csrf-token"]',
                    ) as HTMLMetaElement | null
                )?.content;

                const response = await fetch(
                    "/recipe/preview-manual-fields",
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            Accept: "application/json",
                            ...(csrf ? { "X-CSRF-TOKEN": csrf } : {}),
                        },
                        body: JSON.stringify(manualFields),
                        signal: controller.signal,
                    },
                );

                if (!response.ok) {
                    const errorData = (await response
                        .json()
                        .catch(() => ({}))) as { message?: string };
                    throw new Error(
                        errorData.message || "Preview request failed",
                    );
                }

                const data = (await response.json()) as {
                    preview?: ImportedRecipePreview;
                };

                setPreviewRecipe(data.preview ?? null);
                setPreviewState(data.preview ? "ready" : "idle");
                setPreviewNote("");
            } catch (error) {
                if (controller.signal.aborted) {
                    return;
                }

                setPreviewRecipe(null);
                setPreviewState("error");
                setPreviewNote(
                    error instanceof Error
                        ? error.message
                        : "Could not build a preview yet. You can still try importing.",
                );
            }
        }, 500);

        return () => {
            controller.abort();
            window.clearTimeout(timeoutId);
        };
    }, [activeTab, manualFields]);

    function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
        const key = e.target.id;
        const value = e.target.value;
        setValues((values) => ({
            ...values,
            [key]: value,
        }));

        if (key === "url") {
            setPreviewRecipe(null);
            setPreviewState("idle");
            setPreviewNote("");
        }

        if (importState === "error" || importState === "success") {
            setImportState("idle");
            setStatusNote("");
        }
    }

    function handleManualUrlChange(e: React.ChangeEvent<HTMLInputElement>) {
        setManualUrl(e.target.value);
        setPreviewRecipe(null);
        setPreviewState("idle");
        setPreviewNote("");

        if (importState === "error" || importState === "success") {
            setImportState("idle");
            setStatusNote("");
        }
    }

    function handleRawInputChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
        setRawInput(e.target.value);
        setPreviewRecipe(null);
        setPreviewState("idle");
        setPreviewNote("");

        if (importState === "error" || importState === "success") {
            setImportState("idle");
            setStatusNote("");
        }
    }

    function handleManualFieldChange(
        e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) {
        const key = e.target.id.replace(/^field-/, "");
        const value = e.target.value;
        setManualFields((fields) => ({
            ...fields,
            [key]: value,
        }));
        setPreviewRecipe(null);
        setPreviewState("idle");
        setPreviewNote("");

        if (importState === "error" || importState === "success") {
            setImportState("idle");
            setStatusNote("");
        }
    }

    function switchTab(tab: "url" | "manual" | "fields" | "image") {
        setActiveTab(tab);
        setPreviewRecipe(null);
        setPreviewState("idle");
        setPreviewNote("");
        setImportState("idle");
        setStatusNote("");
    }

    function handleImageSelected(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];

        if (!file) {
            return;
        }

        setOcrText("");
        setOcrState("idle");
        setOcrNote("");
        setOcrProgress(0);
        setOcrEnhancedPreview(null);

        const reader = new FileReader();
        reader.onload = () => {
            setOcrImagePreview(reader.result as string);
        };
        reader.readAsDataURL(file);
    }

    async function handleExtractText() {
        if (!ocrImagePreview) {
            return;
        }

        setOcrState("loading");
        setOcrNote("Enhancing image...");
        setOcrProgress(0);

        try {
            const enhancedImage =
                await preprocessImageForOcr(ocrImagePreview);
            setOcrEnhancedPreview(enhancedImage);
            setOcrNote("Reading text from the image...");

            const { createWorker } = await import("tesseract.js");
            const worker = await createWorker("eng", 1, {
                logger: (m: { status: string; progress: number }) => {
                    if (m.status === "recognizing text") {
                        setOcrProgress(Math.round(m.progress * 100));
                    }
                },
            });

            const { data } = await worker.recognize(enhancedImage);
            await worker.terminate();

            setOcrText(data.text.trim());
            setOcrState("done");
            setOcrNote("");
        } catch (error) {
            setOcrState("error");
            setOcrNote(
                error instanceof Error
                    ? error.message
                    : "Could not read text from that image. Try a clearer photo.",
            );
        }
    }

    function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();

        if (activeTab === "fields" || activeTab === "image") {
            if (
                !manualFields.name.trim() ||
                !manualFields.ingredients.trim() ||
                !manualFields.directions.trim()
            ) {
                setImportState("error");
                setStatusNote(
                    "Name, ingredients, and directions are required.",
                );
                return;
            }

            router.post(
                "/recipe/manual-fields",
                { ...manualFields, user_id: auth.user.id },
                {
                    preserveScroll: true,
                    onStart: () => {
                        setImportState("importing");
                        setStatusNote("Saving recipe...");
                    },
                    onSuccess: () => {
                        setImportState("success");
                        setStatusNote("Recipe imported successfully.");
                    },
                    onError: () => {
                        setImportState("error");
                        setStatusNote(
                            "We could not save that recipe. Check the required fields.",
                        );
                    },
                },
            );
            return;
        }

        if (activeTab === "manual") {
            if (!manualUrl.trim() || !rawInput.trim()) {
                setImportState("error");
                setStatusNote(
                    "Paste the recipe's source URL and its HTML or JSON-LD data to import it.",
                );
                return;
            }

            router.post(
                "/recipe/manual",
                {
                    url: manualUrl,
                    raw_input: rawInput,
                    user_id: auth.user.id,
                },
                {
                    preserveScroll: true,
                    onStart: () => {
                        setImportState("importing");
                        setStatusNote("Parsing pasted recipe data...");
                    },
                    onSuccess: () => {
                        setImportState("success");
                        setStatusNote("Recipe imported successfully.");
                    },
                    onError: () => {
                        setImportState("error");
                        setStatusNote(
                            "We could not import that data. Check that it includes valid HTML or JSON-LD recipe markup.",
                        );
                    },
                },
            );
            return;
        }

        if (!values.url.trim()) {
            setImportState("error");
            setStatusNote("Paste a recipe URL to start importing.");
            return;
        }

        router.post("/recipe", values, {
            preserveScroll: true,
            onStart: () => {
                setImportState("importing");
                setStatusNote("Fetching recipe data and parsing content...");
            },
            onSuccess: () => {
                setImportState("success");
                setStatusNote("Recipe imported successfully.");
            },
            onError: () => {
                setImportState("error");
                setStatusNote(
                    "We could not import that URL. Try another recipe link.",
                );
            },
        });
    }

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={
                <h2 className="font-semibold text-xl text-gray-800 dark:text-gray-200 leading-tight">
                    AddRecipe
                </h2>
            }
        >
            <Head title="Add Recipe" />

            <div
                className="bg-white py-6 sm:py-10"
                data-testid="add-recipe-page"
            >
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <section
                        className="mb-6 rounded-3xl border border-red-200/80 bg-white p-8 shadow-sm sm:p-10"
                        data-testid="add-recipe-hero"
                    >
                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-red-700/80">
                            Recipe Import
                        </p>
                        <h1
                            className="mt-1 font-serif text-4xl font-bold tracking-tight text-zinc-900 sm:text-5xl"
                            data-testid="add-recipe-title"
                        >
                            Add a New Recipe
                        </h1>
                        <p className="mt-3 max-w-2xl text-lg text-zinc-600">
                            Found a great recipe on the internet and want to
                            reference it later? Paste the recipe URL and LetsEat
                            will scrape and save it to your shared recipe
                            library.
                        </p>
                    </section>

                    <div className="grid gap-6 lg:grid-cols-5 lg:items-start">
                        <section
                            className="overflow-hidden rounded-2xl border border-red-200 bg-white p-6 shadow-sm sm:p-8 lg:col-span-3"
                            data-testid="add-recipe-form-section"
                        >
                            <div className="mb-6 grid gap-3 sm:grid-cols-3">
                                <div className="rounded-xl border border-red-200 bg-red-50/60 p-3">
                                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-red-700/80">
                                        Step 1
                                    </p>
                                    <p className="mt-1 text-sm font-medium text-zinc-800">
                                        Paste recipe URL
                                    </p>
                                </div>
                                <div className="rounded-xl border border-red-200 bg-red-50/60 p-3">
                                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-red-700/80">
                                        Step 2
                                    </p>
                                    <p className="mt-1 text-sm font-medium text-zinc-800">
                                        LetsEat parses details
                                    </p>
                                </div>
                                <div className="rounded-xl border border-red-200 bg-red-50/60 p-3">
                                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-red-700/80">
                                        Step 3
                                    </p>
                                    <p className="mt-1 text-sm font-medium text-zinc-800">
                                        Recipe lands in library
                                    </p>
                                </div>
                            </div>

                            <div
                                className="mb-4 flex gap-2"
                                data-testid="add-recipe-tabs"
                            >
                                <button
                                    type="button"
                                    onClick={() => switchTab("url")}
                                    data-testid="add-recipe-tab-url"
                                    className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                                        activeTab === "url"
                                            ? "bg-red-500 text-white"
                                            : "border border-red-200 bg-white text-zinc-700 hover:bg-red-50"
                                    }`}
                                >
                                    By URL
                                </button>
                                <button
                                    type="button"
                                    onClick={() => switchTab("manual")}
                                    data-testid="add-recipe-tab-manual"
                                    className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                                        activeTab === "manual"
                                            ? "bg-red-500 text-white"
                                            : "border border-red-200 bg-white text-zinc-700 hover:bg-red-50"
                                    }`}
                                >
                                    Manual Import
                                </button>
                                <button
                                    type="button"
                                    onClick={() => switchTab("fields")}
                                    data-testid="add-recipe-tab-fields"
                                    className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                                        activeTab === "fields"
                                            ? "bg-red-500 text-white"
                                            : "border border-red-200 bg-white text-zinc-700 hover:bg-red-50"
                                    }`}
                                >
                                    Manual Entry
                                </button>
                                <button
                                    type="button"
                                    onClick={() => switchTab("image")}
                                    data-testid="add-recipe-tab-image"
                                    className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                                        activeTab === "image"
                                            ? "bg-red-500 text-white"
                                            : "border border-red-200 bg-white text-zinc-700 hover:bg-red-50"
                                    }`}
                                >
                                    From Image
                                </button>
                            </div>

                            <form
                                onSubmit={handleSubmit}
                                className="space-y-4"
                                data-testid="add-recipe-form"
                            >
                                {activeTab === "url" ? (
                                    <div>
                                        <label
                                            htmlFor="url"
                                            className="mb-2 block text-sm font-medium text-zinc-700"
                                        >
                                            Recipe URL
                                        </label>
                                        <input
                                            onChange={handleChange}
                                            id="url"
                                            value={values.url}
                                            data-testid="add-recipe-url-input"
                                            className="h-11 w-full rounded-xl border border-red-200 bg-red-50 px-4 text-sm text-zinc-900 placeholder:text-zinc-500 focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-200"
                                            placeholder="https://example.com/recipe"
                                        />
                                        <div className="mt-3 flex flex-wrap gap-2">
                                            <span className="inline-flex rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700">
                                                Typical import: 3-10 seconds
                                            </span>
                                            <span className="inline-flex rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700">
                                                Public recipe URLs work best
                                            </span>
                                            <span className="inline-flex rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700">
                                                We never post back to source
                                                sites
                                            </span>
                                        </div>
                                    </div>
                                ) : activeTab === "manual" ? (
                                    <div className="space-y-4">
                                        <div>
                                            <label
                                                htmlFor="manual-url"
                                                className="mb-2 block text-sm font-medium text-zinc-700"
                                            >
                                                Recipe URL (source link)
                                            </label>
                                            <input
                                                onChange={
                                                    handleManualUrlChange
                                                }
                                                id="manual-url"
                                                value={manualUrl}
                                                data-testid="add-recipe-manual-url-input"
                                                className="h-11 w-full rounded-xl border border-red-200 bg-red-50 px-4 text-sm text-zinc-900 placeholder:text-zinc-500 focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-200"
                                                placeholder="https://example.com/recipe"
                                            />
                                        </div>

                                        <div>
                                            <label
                                                htmlFor="raw-input"
                                                className="mb-2 block text-sm font-medium text-zinc-700"
                                            >
                                                Pasted HTML or JSON-LD
                                            </label>
                                            <textarea
                                                onChange={
                                                    handleRawInputChange
                                                }
                                                id="raw-input"
                                                value={rawInput}
                                                rows={10}
                                                data-testid="add-recipe-raw-input"
                                                className="w-full rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-zinc-900 placeholder:text-zinc-500 focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-200"
                                                placeholder="Paste the page's full HTML (View Source) or just its JSON-LD recipe <script> contents"
                                            />
                                            <p className="mt-2 text-xs text-zinc-500">
                                                Use this when a site blocks
                                                our scraper. Open the recipe
                                                in your own browser, view the
                                                page source, and paste it
                                                here. Pasting the full HTML
                                                also preserves grouped
                                                ingredients and notes;
                                                pasting just the JSON-LD
                                                script contents works too but
                                                skips those extras.
                                            </p>
                                        </div>
                                    </div>
                                ) : activeTab === "fields" ? (
                                    <div className="space-y-4">
                                        <p className="text-xs text-zinc-500">
                                            For recipes with no source page
                                            at all — like one copied out
                                            of a cookbook. Type it in
                                            directly.
                                        </p>

                                        <div>
                                            <label
                                                htmlFor="field-name"
                                                className="mb-2 block text-sm font-medium text-zinc-700"
                                            >
                                                Recipe Name
                                            </label>
                                            <input
                                                onChange={
                                                    handleManualFieldChange
                                                }
                                                id="field-name"
                                                value={manualFields.name}
                                                data-testid="add-recipe-field-name"
                                                className="h-11 w-full rounded-xl border border-red-200 bg-red-50 px-4 text-sm text-zinc-900 placeholder:text-zinc-500 focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-200"
                                                placeholder="Grandma's Chocolate Chip Cookies"
                                            />
                                        </div>

                                        <div className="grid gap-4 sm:grid-cols-3">
                                            <div>
                                                <label
                                                    htmlFor="field-source"
                                                    className="mb-2 block text-sm font-medium text-zinc-700"
                                                >
                                                    Source / Reference
                                                </label>
                                                <input
                                                    onChange={
                                                        handleManualFieldChange
                                                    }
                                                    id="field-source"
                                                    value={
                                                        manualFields.source
                                                    }
                                                    data-testid="add-recipe-field-source"
                                                    className="h-11 w-full rounded-xl border border-red-200 bg-red-50 px-4 text-sm text-zinc-900 placeholder:text-zinc-500 focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-200"
                                                    placeholder="Salt Fat Acid Heat p.142"
                                                />
                                            </div>
                                            <div>
                                                <label
                                                    htmlFor="field-category"
                                                    className="mb-2 block text-sm font-medium text-zinc-700"
                                                >
                                                    Category
                                                </label>
                                                <input
                                                    onChange={
                                                        handleManualFieldChange
                                                    }
                                                    id="field-category"
                                                    value={
                                                        manualFields.category
                                                    }
                                                    data-testid="add-recipe-field-category"
                                                    className="h-11 w-full rounded-xl border border-red-200 bg-red-50 px-4 text-sm text-zinc-900 placeholder:text-zinc-500 focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-200"
                                                    placeholder="Dessert"
                                                />
                                            </div>
                                            <div>
                                                <label
                                                    htmlFor="field-cuisine"
                                                    className="mb-2 block text-sm font-medium text-zinc-700"
                                                >
                                                    Cuisine
                                                </label>
                                                <input
                                                    onChange={
                                                        handleManualFieldChange
                                                    }
                                                    id="field-cuisine"
                                                    value={
                                                        manualFields.cuisine
                                                    }
                                                    data-testid="add-recipe-field-cuisine"
                                                    className="h-11 w-full rounded-xl border border-red-200 bg-red-50 px-4 text-sm text-zinc-900 placeholder:text-zinc-500 focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-200"
                                                    placeholder="American"
                                                />
                                            </div>
                                        </div>

                                        <div>
                                            <label
                                                htmlFor="field-ingredients"
                                                className="mb-2 block text-sm font-medium text-zinc-700"
                                            >
                                                Ingredients (one per line)
                                            </label>
                                            <textarea
                                                onChange={
                                                    handleManualFieldChange
                                                }
                                                id="field-ingredients"
                                                value={
                                                    manualFields.ingredients
                                                }
                                                rows={6}
                                                data-testid="add-recipe-field-ingredients"
                                                className="w-full rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-zinc-900 placeholder:text-zinc-500 focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-200"
                                                placeholder={
                                                    "1 cup butter\n2 cups flour\n1 tsp salt"
                                                }
                                            />
                                        </div>

                                        <div>
                                            <label
                                                htmlFor="field-directions"
                                                className="mb-2 block text-sm font-medium text-zinc-700"
                                            >
                                                Directions (one step per
                                                line)
                                            </label>
                                            <textarea
                                                onChange={
                                                    handleManualFieldChange
                                                }
                                                id="field-directions"
                                                value={
                                                    manualFields.directions
                                                }
                                                rows={6}
                                                data-testid="add-recipe-field-directions"
                                                className="w-full rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-zinc-900 placeholder:text-zinc-500 focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-200"
                                                placeholder={
                                                    "Cream butter and sugar.\nAdd flour.\nBake at 350F."
                                                }
                                            />
                                        </div>

                                        <div>
                                            <label
                                                htmlFor="field-notes"
                                                className="mb-2 block text-sm font-medium text-zinc-700"
                                            >
                                                Notes (optional, one per
                                                line)
                                            </label>
                                            <textarea
                                                onChange={
                                                    handleManualFieldChange
                                                }
                                                id="field-notes"
                                                value={manualFields.notes}
                                                rows={3}
                                                data-testid="add-recipe-field-notes"
                                                className="w-full rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-zinc-900 placeholder:text-zinc-500 focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-200"
                                                placeholder="Freezes well."
                                            />
                                        </div>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        <p className="text-xs text-zinc-500">
                                            Upload a photo of the recipe.
                                            Text is extracted right in your
                                            browser (nothing is uploaded to a
                                            server) — review and copy
                                            what you need into the fields
                                            below, then save.
                                        </p>

                                        <div>
                                            <label
                                                htmlFor="image-upload"
                                                className="mb-2 block text-sm font-medium text-zinc-700"
                                            >
                                                Recipe Photo
                                            </label>
                                            <input
                                                onChange={
                                                    handleImageSelected
                                                }
                                                id="image-upload"
                                                type="file"
                                                accept="image/*"
                                                data-testid="add-recipe-image-input"
                                                className="block w-full text-sm text-zinc-700"
                                            />
                                        </div>

                                        {ocrImagePreview ? (
                                            <div
                                                className={`grid gap-3 ${
                                                    ocrEnhancedPreview
                                                        ? "sm:grid-cols-2"
                                                        : ""
                                                }`}
                                            >
                                                <div>
                                                    <div className="overflow-hidden rounded-xl border border-red-200">
                                                        <img
                                                            src={
                                                                ocrImagePreview
                                                            }
                                                            alt="Recipe to extract"
                                                            className="max-h-64 w-full object-contain bg-zinc-50"
                                                        />
                                                    </div>
                                                    {ocrEnhancedPreview ? (
                                                        <p className="mt-1 text-center text-xs text-zinc-500">
                                                            Original
                                                        </p>
                                                    ) : null}
                                                </div>
                                                {ocrEnhancedPreview ? (
                                                    <div>
                                                        <div className="overflow-hidden rounded-xl border border-red-200">
                                                            <img
                                                                src={
                                                                    ocrEnhancedPreview
                                                                }
                                                                alt="Enhanced for text reading"
                                                                className="max-h-64 w-full object-contain bg-zinc-50"
                                                            />
                                                        </div>
                                                        <p className="mt-1 text-center text-xs text-zinc-500">
                                                            Enhanced for OCR
                                                        </p>
                                                    </div>
                                                ) : null}
                                            </div>
                                        ) : null}

                                        <div className="flex items-center gap-3">
                                            <button
                                                type="button"
                                                onClick={handleExtractText}
                                                disabled={
                                                    !ocrImagePreview ||
                                                    ocrState === "loading"
                                                }
                                                data-testid="add-recipe-extract-text"
                                                className="rounded-full bg-zinc-800 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-900 disabled:cursor-not-allowed disabled:opacity-50"
                                            >
                                                {ocrState === "loading"
                                                    ? `Reading text... ${ocrProgress}%`
                                                    : "Extract Text"}
                                            </button>
                                            {ocrNote ? (
                                                <span className="text-xs text-amber-700">
                                                    {ocrNote}
                                                </span>
                                            ) : null}
                                        </div>

                                        {ocrText ? (
                                            <div>
                                                <label
                                                    htmlFor="ocr-text"
                                                    className="mb-2 block text-sm font-medium text-zinc-700"
                                                >
                                                    Extracted Text (copy
                                                    what you need below)
                                                </label>
                                                <textarea
                                                    onChange={(e) =>
                                                        setOcrText(
                                                            e.target.value,
                                                        )
                                                    }
                                                    id="ocr-text"
                                                    value={ocrText}
                                                    rows={8}
                                                    data-testid="add-recipe-ocr-text"
                                                    className="w-full rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-zinc-900 focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-200"
                                                />
                                            </div>
                                        ) : null}

                                        <div className="h-px bg-red-200" />

                                        <div>
                                            <label
                                                htmlFor="field-name"
                                                className="mb-2 block text-sm font-medium text-zinc-700"
                                            >
                                                Recipe Name
                                            </label>
                                            <input
                                                onChange={
                                                    handleManualFieldChange
                                                }
                                                id="field-name"
                                                value={manualFields.name}
                                                data-testid="add-recipe-field-name-image"
                                                className="h-11 w-full rounded-xl border border-red-200 bg-red-50 px-4 text-sm text-zinc-900 placeholder:text-zinc-500 focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-200"
                                                placeholder="Grandma's Chocolate Chip Cookies"
                                            />
                                        </div>

                                        <div className="grid gap-4 sm:grid-cols-3">
                                            <div>
                                                <label
                                                    htmlFor="field-source"
                                                    className="mb-2 block text-sm font-medium text-zinc-700"
                                                >
                                                    Source / Reference
                                                </label>
                                                <input
                                                    onChange={
                                                        handleManualFieldChange
                                                    }
                                                    id="field-source"
                                                    value={
                                                        manualFields.source
                                                    }
                                                    data-testid="add-recipe-field-source-image"
                                                    className="h-11 w-full rounded-xl border border-red-200 bg-red-50 px-4 text-sm text-zinc-900 placeholder:text-zinc-500 focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-200"
                                                    placeholder="Salt Fat Acid Heat p.142"
                                                />
                                            </div>
                                            <div>
                                                <label
                                                    htmlFor="field-category"
                                                    className="mb-2 block text-sm font-medium text-zinc-700"
                                                >
                                                    Category
                                                </label>
                                                <input
                                                    onChange={
                                                        handleManualFieldChange
                                                    }
                                                    id="field-category"
                                                    value={
                                                        manualFields.category
                                                    }
                                                    data-testid="add-recipe-field-category-image"
                                                    className="h-11 w-full rounded-xl border border-red-200 bg-red-50 px-4 text-sm text-zinc-900 placeholder:text-zinc-500 focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-200"
                                                    placeholder="Dessert"
                                                />
                                            </div>
                                            <div>
                                                <label
                                                    htmlFor="field-cuisine"
                                                    className="mb-2 block text-sm font-medium text-zinc-700"
                                                >
                                                    Cuisine
                                                </label>
                                                <input
                                                    onChange={
                                                        handleManualFieldChange
                                                    }
                                                    id="field-cuisine"
                                                    value={
                                                        manualFields.cuisine
                                                    }
                                                    data-testid="add-recipe-field-cuisine-image"
                                                    className="h-11 w-full rounded-xl border border-red-200 bg-red-50 px-4 text-sm text-zinc-900 placeholder:text-zinc-500 focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-200"
                                                    placeholder="American"
                                                />
                                            </div>
                                        </div>

                                        <div>
                                            <label
                                                htmlFor="field-ingredients"
                                                className="mb-2 block text-sm font-medium text-zinc-700"
                                            >
                                                Ingredients (one per line)
                                            </label>
                                            <textarea
                                                onChange={
                                                    handleManualFieldChange
                                                }
                                                id="field-ingredients"
                                                value={
                                                    manualFields.ingredients
                                                }
                                                rows={6}
                                                data-testid="add-recipe-field-ingredients-image"
                                                className="w-full rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-zinc-900 placeholder:text-zinc-500 focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-200"
                                                placeholder={
                                                    "1 cup butter\n2 cups flour\n1 tsp salt"
                                                }
                                            />
                                        </div>

                                        <div>
                                            <label
                                                htmlFor="field-directions"
                                                className="mb-2 block text-sm font-medium text-zinc-700"
                                            >
                                                Directions (one step per
                                                line)
                                            </label>
                                            <textarea
                                                onChange={
                                                    handleManualFieldChange
                                                }
                                                id="field-directions"
                                                value={
                                                    manualFields.directions
                                                }
                                                rows={6}
                                                data-testid="add-recipe-field-directions-image"
                                                className="w-full rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-zinc-900 placeholder:text-zinc-500 focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-200"
                                                placeholder={
                                                    "Cream butter and sugar.\nAdd flour.\nBake at 350F."
                                                }
                                            />
                                        </div>

                                        <div>
                                            <label
                                                htmlFor="field-notes"
                                                className="mb-2 block text-sm font-medium text-zinc-700"
                                            >
                                                Notes (optional, one per
                                                line)
                                            </label>
                                            <textarea
                                                onChange={
                                                    handleManualFieldChange
                                                }
                                                id="field-notes"
                                                value={manualFields.notes}
                                                rows={3}
                                                data-testid="add-recipe-field-notes-image"
                                                className="w-full rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-zinc-900 placeholder:text-zinc-500 focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-200"
                                                placeholder="Freezes well."
                                            />
                                        </div>
                                    </div>
                                )}

                                <div className="flex items-center justify-end">
                                    <button
                                        className="rounded-full bg-red-500 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-70"
                                        type="submit"
                                        data-testid="add-recipe-submit"
                                        disabled={importState === "importing"}
                                    >
                                        {importState === "importing"
                                            ? "Importing..."
                                            : activeTab === "url"
                                              ? "Import Recipe from URL"
                                              : activeTab === "manual"
                                                ? "Import Pasted Recipe"
                                                : "Save Recipe"}
                                    </button>
                                </div>
                            </form>

                            {statusNote ? (
                                <div
                                    className={`mt-4 rounded-xl border p-3 text-sm ${
                                        importState === "success"
                                            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                            : importState === "error"
                                              ? "border-amber-200 bg-amber-50 text-amber-800"
                                              : "border-red-200 bg-red-50 text-zinc-700"
                                    }`}
                                    data-testid="add-recipe-status-strip"
                                >
                                    {statusNote}
                                </div>
                            ) : null}
                        </section>

                        <aside
                            className="rounded-2xl border border-red-200 bg-white p-6 shadow-sm lg:col-span-2"
                            data-testid="add-recipe-preview-panel"
                        >
                            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-red-700/80">
                                Import Preview
                            </p>
                            <h2 className="mt-1 font-serif text-2xl font-semibold text-zinc-900">
                                {previewRecipe
                                    ? "Imported Recipe"
                                    : "What we will pull in"}
                            </h2>

                            {previewState === "loading" ? (
                                <p className="mt-2 text-sm text-zinc-600">
                                    {previewNote}
                                </p>
                            ) : null}

                            {previewState === "error" ? (
                                <p className="mt-2 text-sm text-amber-700">
                                    {previewNote}
                                </p>
                            ) : null}

                            {previewRecipe ? (
                                <div className="mt-4 space-y-4">
                                    {previewRecipe.image ? (
                                        <div className="overflow-hidden rounded-xl border border-red-200 bg-red-50/40">
                                            <img
                                                src={previewRecipe.image}
                                                alt={previewRecipe.name}
                                                className="h-40 w-full object-cover"
                                            />
                                        </div>
                                    ) : null}

                                    <div className="rounded-xl border border-red-200 bg-red-50/50 p-4">
                                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-red-700/80">
                                            Imported from
                                        </p>
                                        <p className="mt-1 text-sm font-medium text-zinc-800">
                                            {previewRecipe.site_name ||
                                                previewRecipe.site_domain ||
                                                sourceHost ||
                                                "Unknown source"}
                                        </p>
                                    </div>

                                    <div>
                                        <p className="text-base font-semibold text-zinc-900">
                                            {previewRecipe.name}
                                        </p>
                                        <div className="mt-2 flex flex-wrap gap-2 text-xs text-zinc-700">
                                            {previewRecipe.category ? (
                                                <span className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1">
                                                    {previewRecipe.category}
                                                </span>
                                            ) : null}
                                            {previewRecipe.cuisine ? (
                                                <span className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1">
                                                    {previewRecipe.cuisine}
                                                </span>
                                            ) : null}
                                            {previewRecipe.ingredient_count ? (
                                                <span className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1">
                                                    {
                                                        previewRecipe.ingredient_count
                                                    }{" "}
                                                    ingredients
                                                </span>
                                            ) : null}
                                            {previewRecipe.cook_time ? (
                                                <span className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1">
                                                    {previewRecipe.cook_time}
                                                </span>
                                            ) : null}
                                        </div>
                                    </div>

                                    {previewRecipe.slug ? (
                                        <div className="pt-1">
                                            <Link
                                                href={route(
                                                    "recipe",
                                                    previewRecipe.slug,
                                                )}
                                                className="inline-flex rounded-full bg-red-500 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-600"
                                            >
                                                Open imported recipe
                                            </Link>
                                        </div>
                                    ) : null}
                                </div>
                            ) : (
                                <>
                                    <div className="mt-4 rounded-xl border border-red-200 bg-red-50/50 p-4">
                                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-red-700/80">
                                            Source
                                        </p>
                                        <p className="mt-1 text-sm font-medium text-zinc-800">
                                            {activeTab === "fields"
                                                ? manualFields.source.trim() ||
                                                  "No source entered yet"
                                                : sourceHost ||
                                                  "No URL entered yet"}
                                        </p>
                                    </div>

                                    <ul className="mt-4 space-y-2 text-sm text-zinc-700">
                                        <li className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2">
                                            Recipe title and image
                                        </li>
                                        <li className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2">
                                            Ingredient list
                                        </li>
                                        <li className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2">
                                            Directions and cook-time details
                                        </li>
                                        <li className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2">
                                            Category and cuisine metadata (if
                                            available)
                                        </li>
                                    </ul>
                                </>
                            )}
                        </aside>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
