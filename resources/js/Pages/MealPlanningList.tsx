import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import { Head, Link, router } from "@inertiajs/react";
import decodeHtmlEntities from "@/utils/decodeHtmlEntities";
import {
    type ChecklistItem,
    type CombinedChecklistGroup,
    buildCombinedGroups,
    combinedGroupLabel,
} from "@/utils/mealPlanningChecklist";

type PlannedRecipe = {
    id: number;
    slug?: string | null;
    name: string;
    category: string;
};

export default function MealPlanningList({
    auth,
    mealPlan,
    planRecipes,
    checklistItems,
}: {
    auth: any;
    mealPlan: {
        id: number;
        user_id: number;
        owner_name?: string | null;
        is_shared?: boolean;
        name?: string | null;
        week_start?: string | null;
        week_end?: string | null;
        created_at: string;
        checked_item_ids?: number[];
        pantry_item_ids?: number[];
        checklist_view_mode?: "combined" | "by-meal";
    };
    planRecipes: PlannedRecipe[];
    checklistItems: ChecklistItem[];
}) {
    const [checkedItems, setCheckedItems] = useState<number[]>(
        mealPlan.checked_item_ids ?? [],
    );
    const [pantryItems, setPantryItems] = useState<number[]>(
        mealPlan.pantry_item_ids ?? [],
    );
    const [viewMode, setViewMode] = useState<"combined" | "by-meal">(
        mealPlan.checklist_view_mode ?? "combined",
    );
    const [expandedPantryGroups, setExpandedPantryGroups] = useState<
        Set<number>
    >(new Set());
    const [saveState, setSaveState] = useState<
        "idle" | "saving" | "saved" | "error"
    >("idle");
    const [removingRecipeId, setRemovingRecipeId] = useState<number | null>(
        null,
    );
    const saveTimeoutRef = useRef<number | null>(null);
    const savedStateTimeoutRef = useRef<number | null>(null);

    function removeRecipe(recipeId: number) {
        if (removingRecipeId !== null || planRecipes.length <= 1) {
            return;
        }

        const remainingIds = planRecipes
            .filter((recipe) => recipe.id !== recipeId)
            .map((recipe) => recipe.id);

        if (!remainingIds.length) {
            return;
        }

        setRemovingRecipeId(recipeId);

        router.patch(
            route("meal-planning.update", mealPlan.id),
            { selected_ids: remainingIds },
            {
                preserveScroll: true,
                onFinish: () => setRemovingRecipeId(null),
            },
        );
    }

    const isItemInPantry = useCallback(
        (item: ChecklistItem) =>
            pantryItems.includes(item.id) || item.in_pantry_staple,
        [pantryItems],
    );

    const neededItems = useMemo(
        () => checklistItems.filter((item) => !isItemInPantry(item)),
        [checklistItems, isItemInPantry],
    );
    const pantryMatchedItems = useMemo(
        () => checklistItems.filter((item) => isItemInPantry(item)),
        [checklistItems, isItemInPantry],
    );

    const groupedMealItems = useMemo(() => {
        const groups = planRecipes.map((recipe) => ({
            recipe_id: recipe.id,
            recipe_name: recipe.name,
            neededItems: checklistItems.filter(
                (item) =>
                    item.recipe_id === recipe.id && !isItemInPantry(item),
            ),
            pantryItems: checklistItems.filter(
                (item) => item.recipe_id === recipe.id && isItemInPantry(item),
            ),
        }));

        const knownRecipeIds = new Set(planRecipes.map((recipe) => recipe.id));
        const ungroupedItems = checklistItems.filter(
            (item) => !knownRecipeIds.has(item.recipe_id),
        );

        if (ungroupedItems.length) {
            groups.push({
                recipe_id: -1,
                recipe_name: "Other",
                neededItems: ungroupedItems.filter(
                    (item) => !isItemInPantry(item),
                ),
                pantryItems: ungroupedItems.filter((item) =>
                    isItemInPantry(item),
                ),
            });
        }

        return groups.filter(
            (group) =>
                group.neededItems.length > 0 || group.pantryItems.length > 0,
        );
    }, [planRecipes, checklistItems, isItemInPantry]);

    const combinedNeedGroups = useMemo(
        () => buildCombinedGroups(neededItems),
        [neededItems],
    );
    const combinedPantryGroups = useMemo(
        () => buildCombinedGroups(pantryMatchedItems),
        [pantryMatchedItems],
    );

    useEffect(() => {
        return () => {
            if (saveTimeoutRef.current) {
                window.clearTimeout(saveTimeoutRef.current);
            }

            if (savedStateTimeoutRef.current) {
                window.clearTimeout(savedStateTimeoutRef.current);
            }
        };
    }, []);

    function toggleChecked(itemId: number) {
        setCheckedItems((prev) => {
            const nextChecked = prev.includes(itemId)
                ? prev.filter((id) => id !== itemId)
                : [...prev, itemId];

            queueChecklistState(nextChecked, pantryItems, viewMode);

            return nextChecked;
        });
    }

    function toggleCombinedChecked(itemIds: number[]) {
        setCheckedItems((prev) => {
            const allChecked = itemIds.every((id) => prev.includes(id));
            const nextChecked = allChecked
                ? prev.filter((id) => !itemIds.includes(id))
                : [...new Set([...prev, ...itemIds])];

            queueChecklistState(nextChecked, pantryItems, viewMode);

            return nextChecked;
        });
    }

    function markCombinedInPantry(itemIds: number[]) {
        setPantryItems((prev) => {
            const nextPantry = [...new Set([...prev, ...itemIds])];
            const nextChecked = checkedItems.filter(
                (id) => !itemIds.includes(id),
            );

            setCheckedItems(nextChecked);
            queueChecklistState(nextChecked, nextPantry, viewMode);

            return nextPantry;
        });
    }

    function markInPantry(itemId: number) {
        setPantryItems((prev) => {
            if (prev.includes(itemId)) {
                return prev;
            }

            const nextPantry = [...prev, itemId];
            const nextChecked = checkedItems.filter((id) => id !== itemId);

            setCheckedItems(nextChecked);
            queueChecklistState(nextChecked, nextPantry, viewMode);

            return nextPantry;
        });
    }

    function removeFromPantry(itemIds: number[]) {
        setPantryItems((prev) => {
            const nextPantry = prev.filter((id) => !itemIds.includes(id));

            queueChecklistState(checkedItems, nextPantry, viewMode);

            return nextPantry;
        });
    }

    function markStaplesOutOfStock(stapleIds: number[]) {
        router.patch(
            route("meal-planning.pantry.staples.mark-out"),
            { staple_ids: stapleIds },
            { preserveState: true, preserveScroll: true },
        );
    }

    function togglePantryGroupExpanded(recipeId: number) {
        setExpandedPantryGroups((prev) => {
            const next = new Set(prev);

            if (next.has(recipeId)) {
                next.delete(recipeId);
            } else {
                next.add(recipeId);
            }

            return next;
        });
    }

    function setAndPersistViewMode(nextViewMode: "combined" | "by-meal") {
        setViewMode(nextViewMode);
        queueChecklistState(checkedItems, pantryItems, nextViewMode);
    }

    function queueChecklistState(
        nextChecked: number[],
        nextPantry: number[],
        nextViewMode: "combined" | "by-meal",
    ) {
        if (saveTimeoutRef.current) {
            window.clearTimeout(saveTimeoutRef.current);
        }

        setSaveState("saving");

        saveTimeoutRef.current = window.setTimeout(() => {
            router.patch(
                route("meal-planning.list.state", mealPlan.id),
                {
                    checked_item_ids: nextChecked,
                    pantry_item_ids: nextPantry,
                    checklist_view_mode: nextViewMode,
                },
                {
                    preserveState: true,
                    preserveScroll: true,
                    replace: true,
                    onSuccess: () => {
                        setSaveState("saved");

                        if (savedStateTimeoutRef.current) {
                            window.clearTimeout(savedStateTimeoutRef.current);
                        }

                        savedStateTimeoutRef.current = window.setTimeout(() => {
                            setSaveState("idle");
                        }, 1400);
                    },
                    onError: () => {
                        setSaveState("error");
                    },
                },
            );
        }, 250);
    }

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={
                <h2 className="font-semibold text-xl text-gray-800 dark:text-gray-200 leading-tight">
                    Meal Planning
                </h2>
            }
        >
            <Head title="Meal Planning Checklist" />

            <div
                className="bg-white py-6 sm:py-10"
                data-testid="meal-planning-list-page"
            >
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <section
                        className="mb-8 rounded-3xl border border-red-200/80 bg-white p-8 shadow-sm sm:p-10"
                        data-testid="meal-planning-list-hero"
                    >
                        <h1 className="mt-1 font-serif text-4xl font-bold tracking-tight text-zinc-900 sm:text-5xl">
                            Shopping Checklist
                        </h1>
                        <p className="mt-3 max-w-3xl text-lg text-zinc-600">
                            Combined ingredients from your selected meals. Mark
                            pantry items to hide them from shopping.
                        </p>
                    </section>

                    <section
                        className="mb-6 rounded-2xl border border-red-200 bg-white p-5 shadow-sm"
                        data-testid="meal-planning-selected-recipes"
                    >
                        <p
                            className="mb-2 text-xs font-semibold uppercase tracking-[0.15em] text-red-700/80"
                            data-testid="meal-planning-list-name"
                        >
                            {mealPlan.name || "Saved meal list"}
                        </p>
                        <p
                            className="mb-3 text-sm text-zinc-600"
                            data-testid="meal-planning-list-range"
                        >
                            {formatWeekRange(
                                mealPlan.week_start,
                                mealPlan.week_end,
                            )}
                        </p>
                        {mealPlan.is_shared ? (
                            <p className="mb-3 text-xs font-medium text-zinc-500">
                                Shared by{" "}
                                {mealPlan.owner_name || "another member"}
                            </p>
                        ) : null}
                        <div className="mb-3">
                            <Link
                                href={route("meal-planning.edit", mealPlan.id)}
                                className="inline-flex rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-medium text-red-700 transition-colors hover:bg-red-100"
                                data-testid="meal-planning-edit-plan"
                            >
                                Edit meals in this plan
                            </Link>
                        </div>
                        <h2 className="font-serif text-2xl font-semibold text-zinc-900">
                            Meals in this list
                        </h2>
                        {planRecipes.length ? (
                            <div className="mt-3 flex flex-wrap gap-2">
                                {planRecipes.map((recipe) => (
                                    <span
                                        key={recipe.id}
                                        className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 pl-3 pr-1 py-1 text-xs font-medium text-red-800"
                                        data-testid={`meal-planning-selected-recipe-${recipe.id}`}
                                    >
                                        {recipe.slug ? (
                                            <Link
                                                href={route(
                                                    "recipe",
                                                    recipe.slug,
                                                )}
                                                className="hover:underline"
                                            >
                                                {decodeHtmlEntities(
                                                    recipe.name,
                                                )}
                                            </Link>
                                        ) : (
                                            decodeHtmlEntities(recipe.name)
                                        )}
                                        <button
                                            type="button"
                                            onClick={() =>
                                                removeRecipe(recipe.id)
                                            }
                                            disabled={
                                                planRecipes.length <= 1 ||
                                                removingRecipeId !== null
                                            }
                                            title={
                                                planRecipes.length <= 1
                                                    ? "A plan needs at least one meal"
                                                    : "Remove from this list"
                                            }
                                            className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-red-700 transition-colors hover:bg-red-200 hover:text-red-900 disabled:cursor-not-allowed disabled:opacity-40"
                                            data-testid={`meal-planning-remove-recipe-${recipe.id}`}
                                        >
                                            <span className="sr-only">
                                                Remove{" "}
                                                {decodeHtmlEntities(
                                                    recipe.name,
                                                )}{" "}
                                                from this list
                                            </span>
                                            <svg
                                                viewBox="0 0 20 20"
                                                fill="currentColor"
                                                className="h-3 w-3"
                                                aria-hidden="true"
                                            >
                                                <path
                                                    fillRule="evenodd"
                                                    d="M4.293 4.293a1 1 0 0 1 1.414 0L10 8.586l4.293-4.293a1 1 0 1 1 1.414 1.414L11.414 10l4.293 4.293a1 1 0 0 1-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 0 1-1.414-1.414L8.586 10 4.293 5.707a1 1 0 0 1 0-1.414Z"
                                                    clipRule="evenodd"
                                                />
                                            </svg>
                                        </button>
                                    </span>
                                ))}
                            </div>
                        ) : (
                            <p className="mt-2 text-sm text-zinc-600">
                                No recipes selected yet.
                            </p>
                        )}
                    </section>

                    <section
                        className="rounded-2xl border border-red-200 bg-white p-5 shadow-sm"
                        data-testid="meal-planning-checklist"
                    >
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-3">
                                <h2 className="font-serif text-2xl font-semibold text-zinc-900">
                                    Ingredients to shop
                                </h2>
                                <div
                                    className="inline-flex rounded-full border border-zinc-200 bg-white p-1"
                                    data-testid="meal-planning-view-mode-toggle"
                                >
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setAndPersistViewMode("combined")
                                        }
                                        className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                                            viewMode === "combined"
                                                ? "bg-red-50 text-red-800"
                                                : "text-zinc-600 hover:bg-zinc-50"
                                        }`}
                                        data-testid="meal-planning-view-mode-combined"
                                    >
                                        Combined
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setAndPersistViewMode("by-meal")
                                        }
                                        className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                                            viewMode === "by-meal"
                                                ? "bg-red-50 text-red-800"
                                                : "text-zinc-600 hover:bg-zinc-50"
                                        }`}
                                        data-testid="meal-planning-view-mode-by-meal"
                                    >
                                        By meal
                                    </button>
                                </div>
                            </div>
                            <p
                                className="text-sm text-zinc-600"
                                data-testid="meal-planning-checklist-count"
                            >
                                {neededItems.length} item
                                {neededItems.length === 1 ? "" : "s"} to shop
                            </p>
                            <p
                                className="text-xs text-zinc-500"
                                data-testid="meal-planning-checklist-save-state"
                            >
                                {saveState === "saving" && "Saving..."}
                                {saveState === "saved" && "Saved"}
                                {saveState === "error" && "Save failed"}
                            </p>
                        </div>

                        {viewMode === "combined" ? (
                            <div
                                className="grid grid-cols-1 gap-6 md:grid-cols-2"
                                data-testid="meal-planning-combined-columns"
                            >
                                <div
                                    data-testid="meal-planning-combined-need-column"
                                >
                                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                        <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-red-700/80">
                                            Need ({neededItems.length})
                                        </h3>
                                        <Link
                                            href={route(
                                                "meal-planning.list.checklist",
                                                mealPlan.id,
                                            )}
                                            className="text-xs font-medium text-red-700 underline decoration-red-300 underline-offset-4 hover:text-red-900"
                                            data-testid="meal-planning-view-checklist-link"
                                        >
                                            View checklist
                                        </Link>
                                    </div>

                                    {combinedNeedGroups.length ? (
                                        <ul
                                            className="space-y-2"
                                            data-testid="meal-planning-checklist-items"
                                        >
                                            {combinedNeedGroups.map(
                                                (group) => {
                                                    const isChecked =
                                                        group.itemIds.every(
                                                            (id) =>
                                                                checkedItems.includes(
                                                                    id,
                                                                ),
                                                        );

                                                    return (
                                                        <CombinedChecklistRow
                                                            key={
                                                                group.combine_key
                                                            }
                                                            group={group}
                                                            isChecked={
                                                                isChecked
                                                            }
                                                            onToggleChecked={
                                                                toggleCombinedChecked
                                                            }
                                                            onMarkInPantry={
                                                                markCombinedInPantry
                                                            }
                                                        />
                                                    );
                                                },
                                            )}
                                        </ul>
                                    ) : (
                                        <p
                                            className="text-sm text-zinc-600"
                                            data-testid="meal-planning-checklist-empty"
                                        >
                                            No shopping items left.
                                        </p>
                                    )}
                                </div>

                                <div
                                    data-testid="meal-planning-combined-pantry-column"
                                >
                                    <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-emerald-700">
                                        Pantry ({pantryMatchedItems.length})
                                    </h3>

                                    {combinedPantryGroups.length ? (
                                        <ul
                                            className="space-y-2"
                                            data-testid="meal-planning-pantry-items-list"
                                        >
                                            {combinedPantryGroups.map(
                                                (group) => {
                                                    const manualRemovableIds =
                                                        group.itemIds.filter(
                                                            (id) =>
                                                                pantryItems.includes(
                                                                    id,
                                                                ) &&
                                                                !group.stapleItemIds.includes(
                                                                    id,
                                                                ),
                                                        );

                                                    return (
                                                        <CombinedPantryRow
                                                            key={
                                                                group.combine_key
                                                            }
                                                            group={group}
                                                            manualRemovableIds={
                                                                manualRemovableIds
                                                            }
                                                            onMoveToShopping={
                                                                removeFromPantry
                                                            }
                                                            onMarkOut={
                                                                markStaplesOutOfStock
                                                            }
                                                        />
                                                    );
                                                },
                                            )}
                                        </ul>
                                    ) : (
                                        <p
                                            className="text-sm text-zinc-600"
                                            data-testid="meal-planning-pantry-empty"
                                        >
                                            Nothing here yet.
                                        </p>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div
                                className="space-y-4"
                                data-testid="meal-planning-checklist-by-meal"
                            >
                                {groupedMealItems.map((group) => (
                                    <div
                                        key={group.recipe_id}
                                        className="rounded-xl border border-red-100 bg-red-50/25 p-3"
                                        data-testid={`meal-planning-checklist-group-${group.recipe_id}`}
                                    >
                                        <h3
                                            className="mb-2 text-sm font-semibold text-zinc-800"
                                            data-testid={`meal-planning-checklist-group-title-${group.recipe_id}`}
                                        >
                                            {group.recipe_name}
                                        </h3>

                                        {group.neededItems.length > 0 && (
                                            <ul className="space-y-2">
                                                {group.neededItems.map(
                                                    (item) => {
                                                        const isChecked =
                                                            checkedItems.includes(
                                                                item.id,
                                                            );

                                                        return (
                                                            <ChecklistRow
                                                                key={item.id}
                                                                item={item}
                                                                isChecked={
                                                                    isChecked
                                                                }
                                                                onToggleChecked={
                                                                    toggleChecked
                                                                }
                                                                onMarkInPantry={
                                                                    markInPantry
                                                                }
                                                                showMealLabel={
                                                                    false
                                                                }
                                                            />
                                                        );
                                                    },
                                                )}
                                            </ul>
                                        )}

                                        {group.pantryItems.length > 0 && (
                                            <div
                                                className={
                                                    group.neededItems.length >
                                                    0
                                                        ? "mt-3 border-t border-red-100/70 pt-3"
                                                        : ""
                                                }
                                            >
                                                <AlreadyHaveAccordion
                                                    recipeId={group.recipe_id}
                                                    items={group.pantryItems}
                                                    isExpanded={expandedPantryGroups.has(
                                                        group.recipe_id,
                                                    )}
                                                    onToggleExpanded={
                                                        togglePantryGroupExpanded
                                                    }
                                                    pantryItemIds={
                                                        pantryItems
                                                    }
                                                    onMoveToShopping={(
                                                        itemId,
                                                    ) =>
                                                        removeFromPantry([
                                                            itemId,
                                                        ])
                                                    }
                                                />
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>

                    <div
                        className="mt-8 flex flex-wrap items-center gap-4"
                        data-testid="meal-planning-list-footer"
                    >
                        <Link
                            href={route("meal-planning")}
                            className="text-sm font-medium text-red-700 underline decoration-red-300 underline-offset-4 hover:text-red-900"
                        >
                            Back to meal planning
                        </Link>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}

function ChecklistRow({
    item,
    isChecked,
    onToggleChecked,
    onMarkInPantry,
    showMealLabel,
}: {
    item: ChecklistItem;
    isChecked: boolean;
    onToggleChecked: (itemId: number) => void;
    onMarkInPantry: (itemId: number) => void;
    showMealLabel: boolean;
}) {
    return (
        <li
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-100 bg-red-50/40 px-3 py-2"
            data-testid={`meal-planning-checklist-item-${item.id}`}
        >
            <label className="flex min-w-0 flex-1 items-start gap-3">
                <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onToggleChecked(item.id)}
                    className="mt-1 rounded border-red-300 bg-red-50 text-red-600 focus:ring-red-500"
                    data-testid={`meal-planning-checklist-item-check-${item.id}`}
                />
                <span className="min-w-0">
                    <span
                        className={`block text-sm ${isChecked ? "text-zinc-500 line-through" : "text-zinc-900"}`}
                    >
                        {item.ingredient}
                    </span>
                    {showMealLabel && (
                        <span className="block text-xs text-zinc-600">
                            {item.recipe_name}
                        </span>
                    )}
                </span>
            </label>

            <button
                type="button"
                onClick={() => onMarkInPantry(item.id)}
                className="rounded-full border border-red-200 bg-white px-3 py-1 text-xs font-medium text-red-700 transition-colors hover:bg-red-100"
                data-testid={`meal-planning-checklist-item-pantry-${item.id}`}
            >
                In the pantry
            </button>
        </li>
    );
}

function CombinedChecklistRow({
    group,
    isChecked,
    onToggleChecked,
    onMarkInPantry,
}: {
    group: CombinedChecklistGroup;
    isChecked: boolean;
    onToggleChecked: (itemIds: number[]) => void;
    onMarkInPantry: (itemIds: number[]) => void;
}) {
    const testId = group.itemIds[0];

    return (
        <li
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-100 bg-red-50/40 px-3 py-2"
            data-testid={`meal-planning-checklist-item-${testId}`}
        >
            <label className="flex min-w-0 flex-1 items-start gap-3">
                <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onToggleChecked(group.itemIds)}
                    className="mt-1 rounded border-red-300 bg-red-50 text-red-600 focus:ring-red-500"
                    data-testid={`meal-planning-checklist-item-check-${testId}`}
                />
                <span className="min-w-0">
                    <span
                        className={`block text-sm ${isChecked ? "text-zinc-500 line-through" : "text-zinc-900"}`}
                    >
                        {combinedGroupLabel(group)}
                    </span>
                    <span className="block text-xs text-zinc-600">
                        {group.recipeNames.join(", ")}
                    </span>
                </span>
            </label>

            <button
                type="button"
                onClick={() => onMarkInPantry(group.itemIds)}
                className="rounded-full border border-red-200 bg-white px-3 py-1 text-xs font-medium text-red-700 transition-colors hover:bg-red-100"
                data-testid={`meal-planning-checklist-item-pantry-${testId}`}
            >
                In the pantry
            </button>
        </li>
    );
}

function PantryMatchedRow({
    item,
    canMoveToShopping,
    onMoveToShopping,
}: {
    item: ChecklistItem;
    canMoveToShopping: boolean;
    onMoveToShopping: () => void;
}) {
    return (
        <li
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50/80 px-3 py-2"
            data-testid={`meal-planning-pantry-item-${item.id}`}
        >
            <div className="min-w-0 flex-1">
                <span className="block text-sm text-zinc-700">
                    {item.ingredient}
                </span>
                <span className="block text-xs text-emerald-700">
                    {item.in_pantry_staple
                        ? "Matches your pantry staple"
                        : "Marked as in your pantry"}
                </span>
            </div>

            {canMoveToShopping && (
                <button
                    type="button"
                    onClick={onMoveToShopping}
                    className="rounded-full border border-zinc-300 bg-white px-3 py-1 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100"
                    data-testid={`meal-planning-pantry-item-restore-${item.id}`}
                >
                    Need this instead
                </button>
            )}
        </li>
    );
}

function AlreadyHaveAccordion({
    recipeId,
    items,
    isExpanded,
    onToggleExpanded,
    pantryItemIds,
    onMoveToShopping,
}: {
    recipeId: number;
    items: ChecklistItem[];
    isExpanded: boolean;
    onToggleExpanded: (recipeId: number) => void;
    pantryItemIds: number[];
    onMoveToShopping: (itemId: number) => void;
}) {
    return (
        <div data-testid={`meal-planning-checklist-group-pantry-${recipeId}`}>
            <button
                type="button"
                onClick={() => onToggleExpanded(recipeId)}
                className="flex w-full min-w-0 items-baseline gap-1.5 text-left"
                data-testid={`meal-planning-checklist-group-pantry-toggle-${recipeId}`}
            >
                <span
                    className={`inline-block shrink-0 text-[10px] text-emerald-700 transition-transform ${isExpanded ? "rotate-90" : ""}`}
                >
                    ▸
                </span>
                <span className="shrink-0 text-[11px] font-semibold uppercase tracking-[0.12em] text-emerald-700">
                    Already have ({items.length})
                </span>
                {!isExpanded && (
                    <span className="min-w-0 truncate text-xs text-zinc-500">
                        {items.map((item) => item.name).join(", ")}
                    </span>
                )}
            </button>

            {isExpanded && (
                <ul className="mt-2 space-y-2">
                    {items.map((item) => (
                        <PantryMatchedRow
                            key={item.id}
                            item={item}
                            canMoveToShopping={
                                pantryItemIds.includes(item.id) &&
                                !item.in_pantry_staple
                            }
                            onMoveToShopping={() =>
                                onMoveToShopping(item.id)
                            }
                        />
                    ))}
                </ul>
            )}
        </div>
    );
}

function CombinedPantryRow({
    group,
    manualRemovableIds,
    onMoveToShopping,
    onMarkOut,
}: {
    group: CombinedChecklistGroup;
    manualRemovableIds: number[];
    onMoveToShopping: (itemIds: number[]) => void;
    onMarkOut: (stapleIds: number[]) => void;
}) {
    const testId = group.itemIds[0];

    return (
        <li
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50/80 px-3 py-2"
            data-testid={`meal-planning-pantry-item-${testId}`}
        >
            <div className="min-w-0 flex-1">
                <span className="block text-sm text-zinc-700">
                    {combinedGroupLabel(group)}
                </span>
                <span className="block text-xs text-zinc-500">
                    {group.recipeNames.join(", ")}
                </span>
                <span className="block text-xs text-emerald-700">
                    {group.inPantryStaple
                        ? "Matches your pantry staple"
                        : "Marked as in your pantry"}
                </span>
            </div>

            <div className="flex items-center gap-2">
                {group.stapleIds.length > 0 && (
                    <button
                        type="button"
                        onClick={() => onMarkOut(group.stapleIds)}
                        className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700 transition-colors hover:bg-amber-100"
                        data-testid={`meal-planning-pantry-item-out-${testId}`}
                    >
                        I'm out
                    </button>
                )}

                {manualRemovableIds.length > 0 && (
                    <button
                        type="button"
                        onClick={() => onMoveToShopping(manualRemovableIds)}
                        className="rounded-full border border-zinc-300 bg-white px-3 py-1 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100"
                        data-testid={`meal-planning-pantry-item-restore-${testId}`}
                    >
                        Move to shopping list
                    </button>
                )}
            </div>
        </li>
    );
}

function formatWeekRange(start?: string | null, end?: string | null): string {
    if (!start || !end) {
        return "Week range unavailable";
    }

    const startDate = new Date(start);
    const endDate = new Date(end);

    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
        return "Week range unavailable";
    }

    const startLabel = new Intl.DateTimeFormat("en-US", {
        month: "long",
        day: "numeric",
    }).format(startDate);
    const endLabel = new Intl.DateTimeFormat("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
    }).format(endDate);

    return `${startLabel} to ${endLabel}`;
}
