import { describe, expect, it } from "vitest";
import { splitStepIngredients } from "./splitStepIngredients";

describe("splitStepIngredients", () => {
    it("turns a run of amounts into a list, keeping the surrounding text", () => {
        const text =
            "In a bowl, toss together the chicken, yogurt, 3 cloves garlic, 1 tablespoon ginger, 1/2 - 1 teaspoon cayenne pepper, and 1 teaspoon salt. Let sit 5-10 minutes.";

        expect(splitStepIngredients(text)).toEqual([
            {
                type: "list",
                lead: "In a bowl, toss together:",
                items: [
                    "the chicken",
                    "yogurt",
                    "3 cloves garlic",
                    "1 tablespoon ginger",
                    "1/2 - 1 teaspoon cayenne pepper",
                    "1 teaspoon salt",
                ],
            },
            { type: "text", text: "Let sit 5-10 minutes." },
        ]);
    });

    it("splits a leading verb off the first item and keeps a trailing 'and' item", () => {
        const text =
            "Cook the onion. Add 2 tablespoons butter, 3 cloves garlic, 1 teaspoon cumin, and the chili flakes. Season with salt.";

        expect(splitStepIngredients(text)).toEqual([
            { type: "text", text: "Cook the onion." },
            {
                type: "list",
                lead: "Add:",
                items: [
                    "2 tablespoons butter",
                    "3 cloves garlic",
                    "1 teaspoon cumin",
                    "the chili flakes",
                ],
            },
            { type: "text", text: "Season with salt." },
        ]);
    });

    it("leaves ordinary comma sentences and short ingredient mentions alone", () => {
        for (const text of [
            "Heat the oil, add the chicken, and stir until browned.",
            "Add 1 cup water and the coconut milk. Stir in 1 tablespoon butter.",
            "Add 1 cup water, 2 tablespoons butter, then stir.",
        ]) {
            expect(splitStepIngredients(text)).toEqual([{ type: "text", text }]);
        }
    });
});
