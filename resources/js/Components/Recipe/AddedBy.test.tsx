// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import AddedBy from "./AddedBy";

describe("AddedBy", () => {
    it("links to the recipes added by that user", () => {
        render(<AddedBy recipe={{ user: { id: 7, name: "Amira" } }} />);

        const link = screen.getByTestId("added-by-link-7");
        expect(link).toHaveTextContent("Added by: Amira");
        expect(link).toHaveAttribute("href", "/recipes?user=7");
    });

    it("renders nothing when the recipe has no user", () => {
        const { container } = render(<AddedBy recipe={{ user: null }} />);

        expect(container).toBeEmptyDOMElement();
    });
});
