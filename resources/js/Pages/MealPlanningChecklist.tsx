import { useMemo, useRef, useState } from "react";
import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import { Head, Link, router } from "@inertiajs/react";
import {
    type ChecklistItem,
    buildCombinedGroups,
    combinedGroupLabel,
} from "@/utils/mealPlanningChecklist";

export default function MealPlanningChecklist({
    auth,
    mealPlan,
    checklistItems,
}: {
    auth: any;
    mealPlan: {
        id: number;
        name?: string | null;
        week_start?: string | null;
        week_end?: string | null;
        checked_item_ids?: number[];
        pantry_item_ids?: number[];
        checklist_view_mode?: "combined" | "by-meal";
    };
    checklistItems: ChecklistItem[];
}) {
    const [checkedItems, setCheckedItems] = useState<number[]>(
        mealPlan.checked_item_ids ?? [],
    );
    const pantryItemIds = mealPlan.pantry_item_ids ?? [];
    const saveTimeoutRef = useRef<number | null>(null);

    const neededItems = useMemo(
        () =>
            checklistItems.filter(
                (item) =>
                    !pantryItemIds.includes(item.id) &&
                    !item.in_pantry_staple,
            ),
        [checklistItems, pantryItemIds],
    );

    const groups = useMemo(
        () => buildCombinedGroups(neededItems),
        [neededItems],
    );

    const sortedGroups = useMemo(() => {
        const isGroupChecked = (itemIds: number[]) =>
            itemIds.every((id) => checkedItems.includes(id));

        return [...groups].sort((a, b) => {
            const aChecked = isGroupChecked(a.itemIds) ? 1 : 0;
            const bChecked = isGroupChecked(b.itemIds) ? 1 : 0;

            return aChecked - bChecked;
        });
    }, [groups, checkedItems]);

    function toggleGroupChecked(itemIds: number[]) {
        setCheckedItems((prev) => {
            const allChecked = itemIds.every((id) => prev.includes(id));
            const nextChecked = allChecked
                ? prev.filter((id) => !itemIds.includes(id))
                : [...new Set([...prev, ...itemIds])];

            if (saveTimeoutRef.current) {
                window.clearTimeout(saveTimeoutRef.current);
            }

            saveTimeoutRef.current = window.setTimeout(() => {
                router.patch(
                    route("meal-planning.list.state", mealPlan.id),
                    {
                        checked_item_ids: nextChecked,
                        pantry_item_ids: pantryItemIds,
                        checklist_view_mode:
                            mealPlan.checklist_view_mode ?? "combined",
                    },
                    {
                        preserveState: true,
                        preserveScroll: true,
                        replace: true,
                    },
                );
            }, 250);

            return nextChecked;
        });
    }

    const remainingCount = sortedGroups.filter(
        (group) => !group.itemIds.every((id) => checkedItems.includes(id)),
    ).length;

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={
                <h2 className="font-semibold text-xl text-gray-800 dark:text-gray-200 leading-tight">
                    Meal Planning
                </h2>
            }
        >
            <Head title="Shopping Checklist" />

            <div
                className="bg-white py-6 sm:py-10"
                data-testid="meal-planning-checklist-page"
            >
                <div className="mx-auto max-w-2xl px-4 sm:px-6">
                    <div className="mb-4 flex items-center justify-between gap-3">
                        <div>
                            <h1 className="font-serif text-3xl font-bold tracking-tight text-zinc-900">
                                {mealPlan.name || "Shopping Checklist"}
                            </h1>
                            <p
                                className="mt-1 text-sm text-zinc-600"
                                data-testid="meal-planning-checklist-remaining"
                            >
                                {remainingCount} item
                                {remainingCount === 1 ? "" : "s"} left
                            </p>
                        </div>
                        <Link
                            href={route("meal-planning.list", mealPlan.id)}
                            className="shrink-0 text-sm font-medium text-red-700 underline decoration-red-300 underline-offset-4 hover:text-red-900"
                            data-testid="meal-planning-checklist-back-link"
                        >
                            Back to list
                        </Link>
                    </div>

                    {sortedGroups.length ? (
                        <ul
                            className="space-y-2"
                            data-testid="meal-planning-checklist-shopping-items"
                        >
                            {sortedGroups.map((group) => {
                                const isChecked = group.itemIds.every((id) =>
                                    checkedItems.includes(id),
                                );

                                return (
                                    <li key={group.combine_key}>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                toggleGroupChecked(
                                                    group.itemIds,
                                                )
                                            }
                                            className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
                                                isChecked
                                                    ? "border-zinc-200 bg-zinc-50"
                                                    : "border-red-100 bg-red-50/40 hover:bg-red-50"
                                            }`}
                                            data-testid={`meal-planning-checklist-shopping-item-${group.itemIds[0]}`}
                                        >
                                            <span
                                                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                                                    isChecked
                                                        ? "border-emerald-400 bg-emerald-400 text-white"
                                                        : "border-red-300 bg-white"
                                                }`}
                                            >
                                                {isChecked && (
                                                    <svg
                                                        viewBox="0 0 20 20"
                                                        fill="currentColor"
                                                        className="h-4 w-4"
                                                    >
                                                        <path
                                                            fillRule="evenodd"
                                                            d="M16.707 5.293a1 1 0 010 1.414l-7 7a1 1 0 01-1.414 0l-3-3a1 1 0 111.414-1.414L9 11.586l6.293-6.293a1 1 0 011.414 0z"
                                                            clipRule="evenodd"
                                                        />
                                                    </svg>
                                                )}
                                            </span>
                                            <span className="min-w-0 flex-1">
                                                <span
                                                    className={`block text-base ${
                                                        isChecked
                                                            ? "text-zinc-400 line-through"
                                                            : "text-zinc-900"
                                                    }`}
                                                >
                                                    {combinedGroupLabel(
                                                        group,
                                                    )}
                                                </span>
                                                <span className="block text-xs text-zinc-500">
                                                    {group.recipeNames.join(
                                                        ", ",
                                                    )}
                                                </span>
                                            </span>
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    ) : (
                        <p
                            className="text-sm text-zinc-600"
                            data-testid="meal-planning-checklist-shopping-empty"
                        >
                            Nothing left to shop for.
                        </p>
                    )}
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
