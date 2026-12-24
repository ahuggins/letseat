// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Directions from "./Directions";

describe("Directions", () => {
    it("renders a flat numbered list of steps", () => {
        render(
            <Directions
                recipe={{
                    directions: {
                        0: "Preheat the oven.",
                        1: "Bake for 20 minutes.",
                    },
                }}
            />
        );

        expect(screen.getByTestId("directions-steps").tagName).toBe("OL");
        expect(screen.getByTestId("directions-step-0").tagName).toBe("LI");
        expect(screen.getByTestId("directions-step-0")).toHaveTextContent(
            "Preheat the oven."
        );
        expect(screen.getByTestId("directions-step-1")).toHaveTextContent(
            "Bake for 20 minutes."
        );
    });

    it("renders a named section with an array of sub-steps as an ordered list", () => {
        render(
            <Directions
                recipe={{
                    directions: {
                        "For the sauce": [
                            "Melt the butter.",
                            "Whisk in the flour.",
                        ],
                    },
                }}
            />
        );

        expect(screen.getByText("For the sauce")).toBeInTheDocument();

        const list = screen.getByTestId("directions-list-For the sauce");
        expect(list.tagName).toBe("OL");
        expect(
            screen.getByTestId("directions-list-item-For the sauce-0")
        ).toHaveTextContent("Melt the butter.");
        expect(
            screen.getByTestId("directions-list-item-For the sauce-1")
        ).toHaveTextContent("Whisk in the flour.");
    });

    it("renders a named section with a plain string as a single paragraph", () => {
        render(
            <Directions
                recipe={{
                    directions: {
                        Notes: "Rest for 10 minutes before serving.",
                    },
                }}
            />
        );

        expect(screen.getByTestId("directions-text-Notes")).toHaveTextContent(
            "Rest for 10 minutes before serving."
        );
    });

    it("decodes html entities in step text", () => {
        render(
            <Directions
                recipe={{
                    directions: {
                        0: "Season with salt &amp; pepper.",
                    },
                }}
            />
        );

        expect(screen.getByTestId("directions-step-0")).toHaveTextContent(
            "Season with salt & pepper."
        );
    });

    it("renders an empty container when there are no directions", () => {
        const { getByTestId } = render(<Directions recipe={{}} />);

        expect(getByTestId("directions-content")).toBeEmptyDOMElement();
    });

    it("scales ingredient quantities mentioned in step text when a multiplier is given", () => {
        render(
            <Directions
                recipe={{
                    directions: {
                        0: "Stir in 2 cups flour and bake for 45 minutes at 350°F.",
                    },
                }}
                multiplier={2}
            />
        );

        expect(screen.getByTestId("directions-step-0")).toHaveTextContent(
            "Stir in 4 cups flour and bake for 45 minutes at 350°F."
        );
    });

    it("leaves step text unscaled when multiplier is the default 1x", () => {
        render(
            <Directions
                recipe={{
                    directions: {
                        0: "Stir in 2 cups flour.",
                    },
                }}
            />
        );

        expect(screen.getByTestId("directions-step-0")).toHaveTextContent(
            "Stir in 2 cups flour."
        );
    });
});
