export type ChecklistItem = {
    id: number;
    ingredient: string;
    recipe_id: number;
    recipe_name: string;
    combine_key: string;
    name: string;
    unit: string | null;
    quantity: number | null;
    min_quantity: number | null;
    max_quantity: number | null;
    in_pantry_staple: boolean;
    pantry_staple_ids: number[];
};

export type CombinedChecklistGroup = {
    combine_key: string;
    itemIds: number[];
    stapleItemIds: number[];
    stapleIds: number[];
    name: string;
    unit: string | null;
    quantity: number | null;
    minQuantity: number | null;
    maxQuantity: number | null;
    recipeNames: string[];
    inPantryStaple: boolean;
};

export function formatQuantity(quantity: number): string {
    return Number.isInteger(quantity)
        ? String(quantity)
        : quantity.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

export function combinedGroupLabel(group: CombinedChecklistGroup): string {
    let amount: string | null = null;

    if (group.minQuantity !== null && group.maxQuantity !== null) {
        amount =
            group.minQuantity === group.maxQuantity
                ? formatQuantity(group.minQuantity)
                : `${formatQuantity(group.minQuantity)}-${formatQuantity(group.maxQuantity)}`;
    } else if (group.quantity !== null) {
        amount = formatQuantity(group.quantity);
    }

    const parts = [amount, group.unit, group.name].filter(Boolean);

    return parts.join(" ");
}

export function buildCombinedGroups(
    items: ChecklistItem[],
): CombinedChecklistGroup[] {
    const groups = new Map<
        string,
        {
            itemIds: number[];
            stapleItemIds: number[];
            stapleIds: Set<number>;
            name: string;
            unit: string | null;
            quantity: number | null;
            minQuantity: number | null;
            maxQuantity: number | null;
            recipeNames: Set<string>;
        }
    >();

    for (const item of items) {
        const existing = groups.get(item.combine_key);

        if (!existing) {
            groups.set(item.combine_key, {
                itemIds: [item.id],
                stapleItemIds: item.in_pantry_staple ? [item.id] : [],
                stapleIds: new Set(item.pantry_staple_ids),
                name: item.name,
                unit: item.unit,
                quantity: item.quantity,
                minQuantity: item.min_quantity,
                maxQuantity: item.max_quantity,
                recipeNames: new Set([item.recipe_name]),
            });

            continue;
        }

        existing.itemIds.push(item.id);
        if (item.in_pantry_staple) {
            existing.stapleItemIds.push(item.id);
        }
        for (const stapleId of item.pantry_staple_ids) {
            existing.stapleIds.add(stapleId);
        }
        existing.recipeNames.add(item.recipe_name);
        existing.quantity =
            existing.quantity === null || item.quantity === null
                ? null
                : existing.quantity + item.quantity;
        existing.minQuantity =
            existing.minQuantity === null || item.min_quantity === null
                ? null
                : existing.minQuantity + item.min_quantity;
        existing.maxQuantity =
            existing.maxQuantity === null || item.max_quantity === null
                ? null
                : existing.maxQuantity + item.max_quantity;
    }

    return Array.from(groups.entries()).map(([combine_key, group]) => ({
        combine_key,
        itemIds: group.itemIds,
        stapleItemIds: group.stapleItemIds,
        stapleIds: Array.from(group.stapleIds),
        name: group.name,
        unit: group.unit,
        quantity: group.quantity,
        minQuantity: group.minQuantity,
        maxQuantity: group.maxQuantity,
        recipeNames: Array.from(group.recipeNames),
        inPantryStaple: group.stapleItemIds.length > 0,
    }));
}

export function isGroupChecked(
    itemIds: number[],
    checkedItemIds: number[],
): boolean {
    return itemIds.every((id) => checkedItemIds.includes(id));
}

/**
 * Stable-sorts groups so checked ones drop to the bottom, while preserving
 * the original relative order within the unchecked and checked buckets.
 */
export function sortGroupsCheckedLast(
    groups: CombinedChecklistGroup[],
    checkedItemIds: number[],
): CombinedChecklistGroup[] {
    return [...groups].sort((a, b) => {
        const aChecked = isGroupChecked(a.itemIds, checkedItemIds) ? 1 : 0;
        const bChecked = isGroupChecked(b.itemIds, checkedItemIds) ? 1 : 0;

        return aChecked - bChecked;
    });
}
