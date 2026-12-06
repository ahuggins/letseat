// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import InputError from "./InputError";

describe("InputError", () => {
    it("renders the message when one is provided", () => {
        render(<InputError message="Email is required." />);

        expect(screen.getByText("Email is required.")).toBeInTheDocument();
    });

    it("renders nothing when no message is provided", () => {
        const { container } = render(<InputError />);

        expect(container).toBeEmptyDOMElement();
    });

    it("merges a custom className with the default styles", () => {
        render(<InputError message="Oops." className="mt-4" />);

        expect(screen.getByText("Oops.")).toHaveClass(
            "text-sm",
            "text-red-600",
            "mt-4"
        );
    });
});
