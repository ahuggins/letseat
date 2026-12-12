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
});
