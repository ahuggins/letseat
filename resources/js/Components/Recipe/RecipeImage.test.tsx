// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import RecipeImage from "./RecipeImage";

describe("RecipeImage", () => {
    it("renders the image when a url is provided", () => {
        render(<RecipeImage image="https://example.com/photo.jpg" name="Chili" />);

        const img = screen.getByRole("img", { name: "Chili" });
        expect(img).toHaveAttribute("src", "https://example.com/photo.jpg");
    });

    it("falls back to the app logo when there is no image", () => {
        render(<RecipeImage image={null} name="Chili" />);

        expect(screen.queryByRole("img", { name: "Chili" })).toBeNull();
    });

    it("falls back to the app logo when the image fails to load", () => {
        render(<RecipeImage image="https://example.com/broken.jpg" name="Chili" />);

        const img = screen.getByRole("img", { name: "Chili" });
        fireEvent.error(img);

        expect(screen.queryByRole("img", { name: "Chili" })).toBeNull();
    });
});
