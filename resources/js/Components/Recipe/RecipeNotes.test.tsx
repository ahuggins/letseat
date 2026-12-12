// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import RecipeNotes from "./RecipeNotes";

describe("RecipeNotes", () => {
    it("renders each note as a list item", () => {
        render(
            <RecipeNotes
                recipe={{
                    notes: [
                        "Press to an even thickness.",
                        "Cut off any excess that oozes out.",
                    ],
                }}
            />
        );

        expect(screen.getByText("Recipe Notes")).toBeInTheDocument();
        expect(screen.getByTestId("recipe-notes-item-0")).toHaveTextContent(
            "Press to an even thickness."
        );
        expect(screen.getByTestId("recipe-notes-item-1")).toHaveTextContent(
            "Cut off any excess that oozes out."
        );
    });

    it("decodes html entities in note text", () => {
        render(
            <RecipeNotes
                recipe={{
                    notes: ["Season with salt &amp; pepper."],
                }}
            />
        );

        expect(screen.getByTestId("recipe-notes-item-0")).toHaveTextContent(
            "Season with salt & pepper."
        );
    });

    it("renders nothing when there are no notes", () => {
        const { container } = render(<RecipeNotes recipe={{ notes: null }} />);

        expect(container).toBeEmptyDOMElement();
    });

    it("renders nothing when notes is an empty array", () => {
        const { container } = render(<RecipeNotes recipe={{ notes: [] }} />);

        expect(container).toBeEmptyDOMElement();
    });
});
