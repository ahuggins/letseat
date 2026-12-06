// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import ExternalLinkRow from "./ExternalLinkRow";

describe("ExternalLinkRow", () => {
    it("decodes html entities in the site name", () => {
        render(
            <ExternalLinkRow
                name="Amira&#039;s Pantry"
                siteLink="https://amiraspantry.com"
            />
        );

        expect(screen.getByTestId("external-link-site")).toHaveTextContent(
            "Amira's Pantry"
        );
    });

    it("renders the original recipe link when provided", () => {
        render(
            <ExternalLinkRow
                name="Amira's Pantry"
                siteLink="https://amiraspantry.com"
                originalLink="https://amiraspantry.com/recipe"
            />
        );

        expect(screen.getByTestId("external-link-original")).toHaveAttribute(
            "href",
            "https://amiraspantry.com/recipe"
        );
    });
});
