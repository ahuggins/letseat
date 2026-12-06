import { describe, expect, it } from "vitest";
import {
    type ChecklistItem,
    buildCombinedGroups,
    combinedGroupLabel,
    formatQuantity,
    isGroupChecked,
    sortGroupsCheckedLast,
} from "./mealPlanningChecklist";

function makeItem(overrides: Partial<ChecklistItem>): ChecklistItem {
    return {
        id: 1,
        ingredient: "1 clove garlic",
        recipe_id: 1,
        recipe_name: "Recipe",
        combine_key: "garlic|clove",
        name: "garlic",
        unit: "clove",
        quantity: 1,
        min_quantity: null,
        max_quantity: null,
        in_pantry_staple: false,
        pantry_staple_ids: [],
        ...overrides,
    };
}

describe("formatQuantity", () => {
    it("renders whole numbers without decimals", () => {
        expect(formatQuantity(4)).toBe("4");
    });

    it("trims trailing zeros from decimals", () => {
        expect(formatQuantity(1.5)).toBe("1.5");
        expect(formatQuantity(1.25)).toBe("1.25");
    });
});

describe("combinedGroupLabel", () => {
    it("joins quantity, unit, and name", () => {
        const group = buildCombinedGroups([makeItem({})])[0];

        expect(combinedGroupLabel(group)).toBe("1 clove garlic");
    });

    it("renders a range when min and max differ", () => {
        const group = buildCombinedGroups([
            makeItem({ quantity: null, min_quantity: 3, max_quantity: 4 }),
        ])[0];

        expect(combinedGroupLabel(group)).toBe("3-4 clove garlic");
    });

    it("omits the amount when quantity is null", () => {
        const group = buildCombinedGroups([
            makeItem({ quantity: null, unit: null }),
        ])[0];

        expect(combinedGroupLabel(group)).toBe("garlic");
    });
});

describe("buildCombinedGroups", () => {
    it("sums quantities for items sharing a combine key", () => {
        const groups = buildCombinedGroups([
            makeItem({ id: 1, quantity: 3, recipe_name: "Recipe A" }),
            makeItem({ id: 2, quantity: 5, recipe_name: "Recipe B" }),
            makeItem({ id: 3, quantity: 2, recipe_name: "Recipe C" }),
        ]);

        expect(groups).toHaveLength(1);
        expect(groups[0].quantity).toBe(10);
        expect(groups[0].itemIds).toEqual([1, 2, 3]);
        expect(groups[0].recipeNames).toEqual([
            "Recipe A",
            "Recipe B",
            "Recipe C",
        ]);
    });

    it("keeps different combine keys as separate groups", () => {
        const groups = buildCombinedGroups([
            makeItem({ id: 1, combine_key: "garlic|clove" }),
            makeItem({
                id: 2,
                combine_key: "onion|cup",
                name: "onion",
                unit: "cup",
            }),
        ]);

        expect(groups).toHaveLength(2);
    });

    it("falls back to a null total quantity when any item has no quantity", () => {
        const groups = buildCombinedGroups([
            makeItem({ id: 1, quantity: 3 }),
            makeItem({ id: 2, quantity: null }),
        ]);

        expect(groups[0].quantity).toBeNull();
    });

    it("aggregates matched pantry staple ids across items", () => {
        const groups = buildCombinedGroups([
            makeItem({
                id: 1,
                in_pantry_staple: true,
                pantry_staple_ids: [10],
            }),
            makeItem({
                id: 2,
                in_pantry_staple: true,
                pantry_staple_ids: [10, 11],
            }),
        ]);

        expect(groups[0].inPantryStaple).toBe(true);
        expect(groups[0].stapleIds.sort()).toEqual([10, 11]);
        expect(groups[0].stapleItemIds).toEqual([1, 2]);
    });
});

describe("isGroupChecked", () => {
    it("is true only when every item id is checked", () => {
        expect(isGroupChecked([1, 2], [1, 2, 3])).toBe(true);
        expect(isGroupChecked([1, 2], [1])).toBe(false);
    });
});

describe("sortGroupsCheckedLast", () => {
    it("moves fully-checked groups to the bottom while preserving order otherwise", () => {
        const groups = buildCombinedGroups([
            makeItem({ id: 1, combine_key: "a", name: "a" }),
            makeItem({ id: 2, combine_key: "b", name: "b" }),
            makeItem({ id: 3, combine_key: "c", name: "c" }),
        ]);

        const sorted = sortGroupsCheckedLast(groups, [2]);

        expect(sorted.map((group) => group.name)).toEqual(["a", "c", "b"]);
    });

    it("does not mutate the input array", () => {
        const groups = buildCombinedGroups([
            makeItem({ id: 1, combine_key: "a" }),
            makeItem({ id: 2, combine_key: "b", name: "b" }),
        ]);
        const original = [...groups];

        sortGroupsCheckedLast(groups, [1]);

        expect(groups).toEqual(original);
    });
});
