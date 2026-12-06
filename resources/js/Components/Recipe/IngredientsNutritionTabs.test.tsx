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
});
