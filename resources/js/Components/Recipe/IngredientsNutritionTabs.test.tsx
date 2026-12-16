// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import IngredientsNutritionTabs from "./IngredientsNutritionTabs";

describe("IngredientsNutritionTabs", () => {
    it("shows the ingredients list by default", () => {
        render(
            <IngredientsNutritionTabs
                ingredients={["2 cups flour", "1 egg"]}
                isIngredientInPantry={() => false}
                recipe={{ nutrition: "" }}
            />
        );

        expect(screen.getByTestId("recipe-ingredients-section")).toHaveTextContent(
            "2 cups flour"
        );
        expect(screen.getByTestId("recipe-tab-ingredients")).toHaveAttribute(
            "aria-selected",
            "true"
        );
    });

    it("flags ingredients that are in the pantry", () => {
        render(
            <IngredientsNutritionTabs
                ingredients={["2 cups flour", "1 egg"]}
                isIngredientInPantry={(ingredient) =>
                    ingredient.includes("flour")
                }
                recipe={{ nutrition: "" }}
            />
        );

        const list = screen.getByTestId("recipe-ingredients-list");
        expect(list).toHaveTextContent("In pantry");
    });

    it("shows a message when there are no ingredients", () => {
        render(
            <IngredientsNutritionTabs
                ingredients={[]}
                isIngredientInPantry={() => false}
                recipe={{ nutrition: "" }}
            />
        );

        expect(
            screen.getByText("Ingredients are not available for this recipe yet.")
        ).toBeInTheDocument();
    });

    it("switches to the nutrition panel when that tab is clicked", () => {
        render(
            <IngredientsNutritionTabs
                ingredients={["2 cups flour"]}
                isIngredientInPantry={() => false}
                recipe={{ nutrition: { calories: "200" } }}
            />
        );

        fireEvent.click(screen.getByTestId("recipe-tab-nutrition"));

        expect(screen.queryByTestId("recipe-ingredients-section")).toBeNull();
        expect(screen.getByTestId("recipe-nutrition-section")).toHaveTextContent(
            "200"
        );
        expect(screen.getByTestId("recipe-tab-nutrition")).toHaveAttribute(
            "aria-selected",
            "true"
        );
    });

    it("shows a message when there is no nutrition data", () => {
        render(
            <IngredientsNutritionTabs
                ingredients={[]}
                isIngredientInPantry={() => false}
                recipe={{ nutrition: "" }}
            />
        );

        fireEvent.click(screen.getByTestId("recipe-tab-nutrition"));

        expect(
            screen.getByText("Nutrition info unavailable.")
        ).toBeInTheDocument();
    });

    it("shows a message when nutrition is undefined", () => {
        render(
            <IngredientsNutritionTabs
                ingredients={[]}
                isIngredientInPantry={() => false}
                recipe={{}}
            />
        );

        fireEvent.click(screen.getByTestId("recipe-tab-nutrition"));

        expect(
            screen.getByText("Nutrition info unavailable.")
        ).toBeInTheDocument();
    });

    it("renders grouped ingredients with group headers when ingredientGroups is provided", () => {
        render(
            <IngredientsNutritionTabs
                ingredients={["2 lbs ground beef", "1 red onion"]}
                ingredientGroups={[
                    {
                        group: null,
                        items: [
                            {
                                amount: "2",
                                unit: "lbs",
                                name: "ground beef",
                                notes: null,
                            },
                        ],
                    },
                    {
                        group: "Turkish onion sumac salad:",
                        items: [
                            {
                                amount: "1",
                                unit: null,
                                name: "red onion",
                                notes: "thinly sliced",
                            },
                        ],
                    },
                ]}
                isIngredientInPantry={() => false}
                recipe={{ nutrition: "" }}
            />
        );

        expect(
            screen.getByText("Turkish onion sumac salad:")
        ).toBeInTheDocument();
        expect(
            screen.getByTestId("recipe-ingredient-group-0-item-0")
        ).toHaveTextContent("2 lbs ground beef");
        expect(
            screen.getByTestId("recipe-ingredient-group-1-item-0")
        ).toHaveTextContent("1 red onion (thinly sliced)");
        expect(
            screen.queryByTestId("recipe-ingredients-list")
        ).toBeNull();
    });

    it("flags grouped ingredients that are in the pantry by name", () => {
        render(
            <IngredientsNutritionTabs
                ingredients={[]}
                ingredientGroups={[
                    {
                        group: null,
                        items: [
                            {
                                amount: "2",
                                unit: "lbs",
                                name: "ground beef",
                                notes: null,
                            },
                        ],
                    },
                ]}
                isIngredientInPantry={(ingredient) =>
                    ingredient.includes("ground beef")
                }
                recipe={{ nutrition: "" }}
            />
        );

        expect(
            screen.getByTestId("recipe-ingredient-group-0-item-0")
        ).toHaveTextContent("In pantry");
    });

    it("falls back to the flat ingredients list when ingredientGroups is null", () => {
        render(
            <IngredientsNutritionTabs
                ingredients={["2 cups flour"]}
                ingredientGroups={null}
                isIngredientInPantry={() => false}
                recipe={{ nutrition: "" }}
            />
        );

        expect(screen.getByTestId("recipe-ingredients-list")).toHaveTextContent(
            "2 cups flour"
        );
        expect(screen.queryByTestId("recipe-ingredient-groups")).toBeNull();
    });

    it("falls back to the flat ingredients list when ingredientGroups is an empty array", () => {
        render(
            <IngredientsNutritionTabs
                ingredients={["2 cups flour"]}
                ingredientGroups={[]}
                isIngredientInPantry={() => false}
                recipe={{ nutrition: "" }}
            />
        );

        expect(screen.getByTestId("recipe-ingredients-list")).toHaveTextContent(
            "2 cups flour"
        );
    });

    it("defaults to 1x and scales flat ingredient quantities when a multiplier is clicked", () => {
        render(
            <IngredientsNutritionTabs
                ingredients={["2 cups flour", "1/2 tsp salt"]}
                isIngredientInPantry={() => false}
                recipe={{ nutrition: "" }}
            />
        );

        expect(
            screen.getByTestId("recipe-ingredient-multiplier-1x")
        ).toHaveAttribute("aria-pressed", "true");

        fireEvent.click(screen.getByTestId("recipe-ingredient-multiplier-3x"));

        expect(
            screen.getByTestId("recipe-ingredient-multiplier-3x")
        ).toHaveAttribute("aria-pressed", "true");
        expect(
            screen.getByTestId("recipe-ingredient-multiplier-1x")
        ).toHaveAttribute("aria-pressed", "false");
        expect(screen.getByTestId("recipe-ingredients-list")).toHaveTextContent(
            "6 cups flour"
        );
        expect(screen.getByTestId("recipe-ingredients-list")).toHaveTextContent(
            "1 1/2 tsp salt"
        );
    });

    it("scales grouped ingredient amounts and scales from the original, not the previous multiplier", () => {
        render(
            <IngredientsNutritionTabs
                ingredients={[]}
                ingredientGroups={[
                    {
                        group: null,
                        items: [
                            {
                                amount: "0.5",
                                unit: "cup",
                                name: "sugar",
                                notes: null,
                            },
                        ],
                    },
                ]}
                isIngredientInPantry={() => false}
                recipe={{ nutrition: "" }}
            />
        );

        fireEvent.click(screen.getByTestId("recipe-ingredient-multiplier-2x"));
        expect(
            screen.getByTestId("recipe-ingredient-group-0-item-0")
        ).toHaveTextContent("1 cup sugar");

        fireEvent.click(screen.getByTestId("recipe-ingredient-multiplier-3x"));
        expect(
            screen.getByTestId("recipe-ingredient-group-0-item-0")
        ).toHaveTextContent("1 1/2 cup sugar");
    });

    it("scales the quantity embedded in grouped ingredient notes", () => {
        render(
            <IngredientsNutritionTabs
                ingredients={[]}
                ingredientGroups={[
                    {
                        group: "Pretzel Dough",
                        items: [
                            {
                                amount: "160",
                                unit: "grams",
                                name: "water",
                                notes: "⅔ cup, heated to 120ºF",
                            },
                        ],
                    },
                ]}
                isIngredientInPantry={() => false}
                recipe={{ nutrition: "" }}
            />
        );

        fireEvent.click(screen.getByTestId("recipe-ingredient-multiplier-2x"));

        expect(
            screen.getByTestId("recipe-ingredient-group-0-item-0")
        ).toHaveTextContent("320 grams water (1 1/3 cup, heated to 120ºF)");
    });

    it("scales a range amount like '5-10 grams' instead of leaving it unchanged", () => {
        render(
            <IngredientsNutritionTabs
                ingredients={[]}
                ingredientGroups={[
                    {
                        group: "Topping",
                        items: [
                            {
                                amount: "5-10",
                                unit: "grams",
                                name: "coarse pretzel salt or sea salt",
                                notes: "1-2 teaspoons",
                            },
                        ],
                    },
                ]}
                isIngredientInPantry={() => false}
                recipe={{ nutrition: "" }}
            />
        );

        fireEvent.click(screen.getByTestId("recipe-ingredient-multiplier-2x"));

        expect(
            screen.getByTestId("recipe-ingredient-group-0-item-0")
        ).toHaveTextContent(
            "10-20 grams coarse pretzel salt or sea salt (2-4 teaspoons)"
        );
    });
});
