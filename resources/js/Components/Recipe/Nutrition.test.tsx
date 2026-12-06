// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Nutrition from "./Nutrition";

describe("Nutrition", () => {
    it("renders nothing when there is no nutrition data", () => {
        const { container } = render(<Nutrition recipe={{ nutrition: null }} />);

        expect(container).toBeEmptyDOMElement();
    });

    it("renders nothing when nutrition is an empty object", () => {
        const { container } = render(<Nutrition recipe={{ nutrition: {} }} />);

        expect(container).toBeEmptyDOMElement();
    });

    it("renders rows for a plain nutrition object", () => {
        render(
            <Nutrition
                recipe={{
                    nutrition: {
                        calories: "250 kcal",
                        fatContent: "10g",
                    },
                }}
            />
        );

        expect(screen.getByTestId("nutrition-row-calories")).toHaveTextContent(
            "250 kcal"
        );
        expect(screen.getByTestId("nutrition-row-fatContent")).toHaveTextContent(
            "Fat Content"
        );
    });

    it("excludes the @type key from the rendered rows", () => {
        render(
            <Nutrition
                recipe={{
                    nutrition: {
                        "@type": "NutritionInformation",
                        calories: "250 kcal",
                    },
                }}
            />
        );

        expect(screen.queryByTestId("nutrition-row-@type")).not.toBeInTheDocument();
        expect(screen.getByTestId("nutrition-row-calories")).toBeInTheDocument();
    });

    it("parses nutrition provided as a JSON string", () => {
        render(
            <Nutrition
                recipe={{
                    nutrition: JSON.stringify({ calories: "300 kcal" }),
                }}
            />
        );

        expect(screen.getByTestId("nutrition-row-calories")).toHaveTextContent(
            "300 kcal"
        );
    });

    it("renders nothing when the nutrition string is malformed JSON", () => {
        const { container } = render(
            <Nutrition recipe={{ nutrition: "{not valid json" }} />
        );

        expect(container).toBeEmptyDOMElement();
    });

    it("uses the first element when nutrition is an array of objects", () => {
        render(
            <Nutrition
                recipe={{
                    nutrition: [{ calories: "400 kcal" }, { calories: "999 kcal" }],
                }}
            />
        );

        expect(screen.getByTestId("nutrition-row-calories")).toHaveTextContent(
            "400 kcal"
        );
    });

    it("renders nothing when nutrition is an array without objects", () => {
        const { container } = render(
            <Nutrition recipe={{ nutrition: ["not", "objects"] }} />
        );

        expect(container).toBeEmptyDOMElement();
    });
});
