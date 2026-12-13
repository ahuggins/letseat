import React, { useEffect, useState } from "react";
import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import { Head, Link, router } from "@inertiajs/react";
import Pagination from "@/Pages/Pagination";
import PrimaryButton from "@/Components/PrimaryButton";
import TextInput from "@/Components/TextInput";
import InputLabel from "@/Components/InputLabel";

type AdminRecipe = {
    id: number;
    slug: string;
    name: string;
    image: string | null;
    categories: string[];
    cuisine: string | null;
    tags: string[];
    effort: string | null;
};

export default function AdminRecipes({
    auth,
    recipes,
    filters,
    effortLevels,
    categoryOptions,
    cuisineOptions,
}: {
    auth: any;
    recipes: any;
    filters: { q?: string };
    effortLevels: string[];
    categoryOptions: string[];
    cuisineOptions: string[];
}) {
    const [searchQuery, setSearchQuery] = useState(filters?.q ?? "");

    useEffect(() => {
        setSearchQuery(filters?.q ?? "");
    }, [filters?.q]);

    useEffect(() => {
        const currentQuery = filters?.q ?? "";

        if (searchQuery === currentQuery) {
            return;
        }

        const timeout = window.setTimeout(() => {
            router.get(
                route("admin.recipes"),
                { q: searchQuery },
                { preserveState: true, replace: true },
            );
        }, 350);

        return () => window.clearTimeout(timeout);
    }, [searchQuery]);

    const recipeList: AdminRecipe[] = recipes?.data ?? [];

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={
                <h2 className="text-xl font-semibold leading-tight text-zinc-800">
                    Admin &middot; Recipes
                </h2>
            }
        >
            <Head title="Admin · Recipes" />

            <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
                <p className="mb-6 text-sm text-zinc-600">
                    Add categories, cuisine, tags, and an effort level to make
                    recipes easier to find. These details feed the site
                    search and the category filters on the recipes page.
                </p>

                <div className="mb-6">
                    <TextInput
                        type="text"
                        placeholder="Search recipes to edit..."
                        className="w-full max-w-sm"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>

                <div className="space-y-4">
                    {recipeList.length === 0 && (
                        <p className="rounded-2xl border border-red-100 bg-white p-6 text-sm text-zinc-500">
                            No recipes matched your search.
                        </p>
                    )}

                    {recipeList.map((recipe) => (
                        <AdminRecipeRow
                            key={recipe.id}
                            recipe={recipe}
                            effortLevels={effortLevels}
                            categoryOptions={categoryOptions}
                            cuisineOptions={cuisineOptions}
                        />
                    ))}
                </div>

                {recipes?.data && (
                    <div className="mt-6">
                        <Pagination paginated={recipes} />
                    </div>
                )}
            </div>
        </AuthenticatedLayout>
    );
}

function AdminRecipeRow({
    recipe,
    effortLevels,
    categoryOptions,
    cuisineOptions,
}: {
    recipe: AdminRecipe;
    effortLevels: string[];
    categoryOptions: string[];
    cuisineOptions: string[];
}) {
    const [categories, setCategories] = useState<string[]>(
        recipe.categories ?? [],
    );
    const [cuisine, setCuisine] = useState(recipe.cuisine ?? "");
    const [tagsInput, setTagsInput] = useState((recipe.tags ?? []).join(", "));
    const [effort, setEffort] = useState(recipe.effort ?? "");
    const [isSaving, setIsSaving] = useState(false);
    const [savedAt, setSavedAt] = useState<number | null>(null);

    function parseList(value: string): string[] {
        return value
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean);
    }

    function handleSave() {
        setIsSaving(true);

        router.patch(
            route("admin.recipes.update", recipe.slug),
            {
                categories,
                cuisine: cuisine.trim() || null,
                tags: parseList(tagsInput),
                effort: effort || null,
            },
            {
                preserveScroll: true,
                preserveState: true,
                onFinish: () => setIsSaving(false),
                onSuccess: () => setSavedAt(Date.now()),
            },
        );
    }

    return (
        <div
            className="rounded-2xl border border-red-100 bg-white p-4 shadow-sm sm:p-6"
            data-testid="admin-recipe-row"
        >
            <div className="flex flex-wrap items-center justify-between gap-2">
                <Link
                    href={route("recipe", recipe.slug)}
                    className="font-serif text-lg font-semibold text-zinc-900 hover:text-red-700"
                >
                    {recipe.name}
                </Link>

                {savedAt && !isSaving && (
                    <span className="text-xs font-medium text-emerald-600">
                        Saved
                    </span>
                )}
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                    <InputLabel value="Categories" />
                    <MultiSelectWithAdd
                        idPrefix={`categories-${recipe.id}`}
                        options={categoryOptions}
                        selected={categories}
                        onChange={setCategories}
                        addPlaceholder="New category name"
                    />
                </div>

                <div>
                    <InputLabel
                        htmlFor={`cuisine-${recipe.id}`}
                        value="Cuisine"
                    />
                    <SelectWithAdd
                        id={`cuisine-${recipe.id}`}
                        options={cuisineOptions}
                        value={cuisine}
                        onChange={setCuisine}
                        emptyLabel="Not set"
                        addPlaceholder="New cuisine name"
                    />
                </div>

                <div>
                    <InputLabel htmlFor={`tags-${recipe.id}`} value="Tags" />
                    <TextInput
                        id={`tags-${recipe.id}`}
                        className="mt-1 block w-full"
                        placeholder="freezer-friendly, kid-approved"
                        value={tagsInput}
                        onChange={(e) => setTagsInput(e.target.value)}
                    />
                </div>

                <div>
                    <InputLabel
                        htmlFor={`effort-${recipe.id}`}
                        value="Effort"
                    />
                    <select
                        id={`effort-${recipe.id}`}
                        className="mt-1 block w-full rounded-md border-zinc-300 text-sm shadow-sm focus:border-red-400 focus:ring-red-400"
                        value={effort}
                        onChange={(e) => setEffort(e.target.value)}
                    >
                        <option value="">Not set</option>
                        {effortLevels.map((level) => (
                            <option key={level} value={level}>
                                {level}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            <div className="mt-4 flex justify-end">
                <PrimaryButton
                    type="button"
                    onClick={handleSave}
                    disabled={isSaving}
                >
                    {isSaving ? "Saving..." : "Save"}
                </PrimaryButton>
            </div>
        </div>
    );
}

const ADD_NEW_OPTION = "__add_new__";

function MultiSelectWithAdd({
    idPrefix,
    options,
    selected,
    onChange,
    addPlaceholder = "New value",
}: {
    idPrefix: string;
    options: string[];
    selected: string[];
    onChange: (next: string[]) => void;
    addPlaceholder?: string;
}) {
    const [isAdding, setIsAdding] = useState(false);
    const [newValue, setNewValue] = useState("");

    const availableOptions = options.filter(
        (option) => !selected.includes(option),
    );

    function handlePickerChange(value: string) {
        if (value === ADD_NEW_OPTION) {
            setIsAdding(true);
            return;
        }

        if (value) {
            onChange([...selected, value]);
        }
    }

    function handleAddConfirm() {
        const trimmed = newValue.trim();

        if (trimmed && !selected.includes(trimmed)) {
            onChange([...selected, trimmed]);
        }

        setNewValue("");
        setIsAdding(false);
    }

    function handleRemove(value: string) {
        onChange(selected.filter((item) => item !== value));
    }

    return (
        <div className="mt-1">
            {selected.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1.5">
                    {selected.map((value) => (
                        <span
                            key={value}
                            className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700"
                            data-testid={`${idPrefix}-chip`}
                        >
                            {value}
                            <button
                                type="button"
                                onClick={() => handleRemove(value)}
                                className="text-red-400 hover:text-red-700"
                                aria-label={`Remove ${value}`}
                            >
                                &times;
                            </button>
                        </span>
                    ))}
                </div>
            )}

            {isAdding ? (
                <div className="flex gap-1.5">
                    <TextInput
                        id={`${idPrefix}-new`}
                        className="block w-full"
                        autoFocus
                        placeholder={addPlaceholder}
                        value={newValue}
                        onChange={(e) => setNewValue(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter") {
                                e.preventDefault();
                                handleAddConfirm();
                            }

                            if (e.key === "Escape") {
                                setIsAdding(false);
                                setNewValue("");
                            }
                        }}
                    />
                    <button
                        type="button"
                        onClick={handleAddConfirm}
                        className="shrink-0 rounded-md border border-zinc-300 px-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                    >
                        Add
                    </button>
                </div>
            ) : (
                <select
                    id={idPrefix}
                    className="block w-full rounded-md border-zinc-300 text-sm shadow-sm focus:border-red-400 focus:ring-red-400"
                    value=""
                    onChange={(e) => handlePickerChange(e.target.value)}
                >
                    <option value="">Add a category...</option>
                    {availableOptions.map((option) => (
                        <option key={option} value={option}>
                            {option}
                        </option>
                    ))}
                    <option value={ADD_NEW_OPTION}>+ Add new category</option>
                </select>
            )}
        </div>
    );
}

function SelectWithAdd({
    id,
    options,
    value,
    onChange,
    emptyLabel = "Not set",
    addPlaceholder = "New value",
}: {
    id: string;
    options: string[];
    value: string;
    onChange: (next: string) => void;
    emptyLabel?: string;
    addPlaceholder?: string;
}) {
    const [isAdding, setIsAdding] = useState(false);
    const [newValue, setNewValue] = useState("");

    const allOptions =
        value && !options.includes(value) ? [...options, value] : options;

    function handleSelectChange(nextValue: string) {
        if (nextValue === ADD_NEW_OPTION) {
            setIsAdding(true);
            return;
        }

        onChange(nextValue);
    }

    function handleAddConfirm() {
        const trimmed = newValue.trim();

        if (trimmed) {
            onChange(trimmed);
        }

        setNewValue("");
        setIsAdding(false);
    }

    if (isAdding) {
        return (
            <div className="mt-1 flex gap-1.5">
                <TextInput
                    id={`${id}-new`}
                    className="block w-full"
                    autoFocus
                    placeholder={addPlaceholder}
                    value={newValue}
                    onChange={(e) => setNewValue(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddConfirm();
                        }

                        if (e.key === "Escape") {
                            setIsAdding(false);
                            setNewValue("");
                        }
                    }}
                />
                <button
                    type="button"
                    onClick={handleAddConfirm}
                    className="shrink-0 rounded-md border border-zinc-300 px-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                >
                    Add
                </button>
            </div>
        );
    }

    return (
        <select
            id={id}
            className="mt-1 block w-full rounded-md border-zinc-300 text-sm shadow-sm focus:border-red-400 focus:ring-red-400"
            value={value}
            onChange={(e) => handleSelectChange(e.target.value)}
        >
            <option value="">{emptyLabel}</option>
            {allOptions.map((option) => (
                <option key={option} value={option}>
                    {option}
                </option>
            ))}
            <option value={ADD_NEW_OPTION}>+ Add new cuisine</option>
        </select>
    );
}
