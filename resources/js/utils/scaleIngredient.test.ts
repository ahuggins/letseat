import { describe, expect, it } from "vitest";
import {
    formatQuantity,
    scaleAmount,
    scaleIngredientText,
    scaleRecipeText,
} from "./scaleIngredient";

describe("scaleIngredientText", () => {
    it("returns the original text unchanged at 1x", () => {
        expect(scaleIngredientText("2 cups flour", 1)).toBe("2 cups flour");
    });

    it("scales a whole number quantity", () => {
        expect(scaleIngredientText("2 cups flour", 3)).toBe("6 cups flour");
    });

    it("scales a simple fraction", () => {
        expect(scaleIngredientText("1/3 cup extra virgin olive oil", 3)).toBe(
            "1 cup extra virgin olive oil",
        );
    });

    it("scales a mixed number", () => {
        expect(scaleIngredientText("2 1/4 lbs potatoes", 2)).toBe(
            "4 1/2 lbs potatoes",
        );
    });

    it("scales a unicode fraction", () => {
        expect(scaleIngredientText("½ tsp salt", 2)).toBe("1 tsp salt");
    });

    it("scales a whole number plus unicode fraction", () => {
        expect(scaleIngredientText("1 ½ cups cooked millet", 2)).toBe(
            "3 cups cooked millet",
        );
    });

    it("leaves text with no leading quantity unchanged", () => {
        expect(scaleIngredientText("sea salt & black pepper", 2)).toBe(
            "sea salt & black pepper",
        );
    });

    it("leaves non-leading quantities (e.g. in parentheses) untouched", () => {
        expect(scaleIngredientText("1/3 cup olive oil (90 ml)", 3)).toBe(
            "1 cup olive oil (90 ml)",
        );
    });

    it("scales a leading range joined by a hyphen", () => {
        expect(
            scaleIngredientText(
                "5-10 grams coarse pretzel salt or sea salt",
                2,
            ),
        ).toBe("10-20 grams coarse pretzel salt or sea salt");
    });

    it("scales a leading range joined by the word 'to'", () => {
        expect(scaleIngredientText("8 to 10 oz. broccolini", 2)).toBe(
            "16 to 20 oz. broccolini",
        );
    });

    it("scales a unicode fraction followed by descriptive text", () => {
        expect(scaleIngredientText("⅔ cup, heated to 120ºF", 2)).toBe(
            "1 1/3 cup, heated to 120ºF",
        );
    });

    it("does not treat a later standalone 'to' as a range separator", () => {
        // "to" appears well after the leading quantity, so it must not be
        // mistaken for a range separator.
        expect(scaleIngredientText("½ cup water, to taste", 2)).toBe(
            "1 cup water, to taste",
        );
    });
});

describe("formatQuantity", () => {
    it("formats whole numbers without decimals", () => {
        expect(formatQuantity(4)).toBe("4");
    });

    it("formats recognizable fractions", () => {
        expect(formatQuantity(0.5)).toBe("1/2");
        expect(formatQuantity(0.3333333)).toBe("1/3");
        expect(formatQuantity(2.6666667)).toBe("2 2/3");
    });

    it("falls back to a rounded decimal for odd values", () => {
        expect(formatQuantity(1.2345)).toBe("1.23");
    });
});

describe("scaleAmount", () => {
    it("scales a numeric string amount", () => {
        expect(scaleAmount("0.5", 2)).toBe("1");
    });

    it("leaves null/undefined/empty amounts unchanged", () => {
        expect(scaleAmount(null, 2)).toBe(null);
        expect(scaleAmount(undefined, 2)).toBe(undefined);
        expect(scaleAmount("", 2)).toBe("");
    });

    it("returns the original amount at 1x", () => {
        expect(scaleAmount("0.66666666666667", 1)).toBe("0.66666666666667");
    });

    it("scales a range amount like '5-10'", () => {
        expect(scaleAmount("5-10", 2)).toBe("10-20");
    });
});

describe("scaleRecipeText", () => {
    it("returns the original text unchanged at 1x", () => {
        expect(scaleRecipeText("Stir in 2 cups flour.", 1)).toBe(
            "Stir in 2 cups flour.",
        );
    });

    it("scales a quantity mid-sentence", () => {
        expect(scaleRecipeText("Stir in 2 cups flour.", 2)).toBe(
            "Stir in 4 cups flour.",
        );
    });

    it("scales multiple quantities in the same sentence", () => {
        expect(
            scaleRecipeText("Add 1/2 cup sugar and 2 tbsp honey.", 2),
        ).toBe("Add 1 cup sugar and 4 tbsp honey.");
    });

    it("scales a unicode fraction with a unit", () => {
        expect(scaleRecipeText("Add ⅔ cup flour.", 3)).toBe("Add 2 cup flour.");
    });

    it("scales a range quantity with a unit", () => {
        expect(scaleRecipeText("Add 5-10 grams of salt.", 2)).toBe(
            "Add 10-20 grams of salt.",
        );
    });

    it("does not scale oven temperatures", () => {
        expect(scaleRecipeText("Preheat oven to 350°F.", 3)).toBe(
            "Preheat oven to 350°F.",
        );
    });

    it("does not scale bake/cook times", () => {
        expect(scaleRecipeText("Bake for 45 minutes.", 3)).toBe(
            "Bake for 45 minutes.",
        );
    });

    it("does not scale pan sizes", () => {
        expect(scaleRecipeText("Pour into a 9-inch pan.", 3)).toBe(
            "Pour into a 9-inch pan.",
        );
    });

    it("does not scale plain counts with no recognized unit", () => {
        expect(scaleRecipeText("Crack 2 eggs into a bowl.", 2)).toBe(
            "Crack 2 eggs into a bowl.",
        );
    });

    it("handles null/undefined text", () => {
        expect(scaleRecipeText(null, 2)).toBe("");
        expect(scaleRecipeText(undefined, 2)).toBe("");
    });
});
