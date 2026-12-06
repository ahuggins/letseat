import { describe, expect, it } from "vitest";
import decodeHtmlEntities from "./decodeHtmlEntities";

describe("decodeHtmlEntities", () => {
    it("decodes known named entities", () => {
        expect(decodeHtmlEntities("Salt &amp; Pepper")).toBe("Salt & Pepper");
        expect(decodeHtmlEntities("&quot;Chef&apos;s&quot;")).toBe(
            "\"Chef's\""
        );
        expect(decodeHtmlEntities("1 &lt; 2 &gt; 0")).toBe("1 < 2 > 0");
        expect(decodeHtmlEntities("a&nbsp;b")).toBe("a b");
    });

    it("decodes decimal numeric entities", () => {
        expect(decodeHtmlEntities("caf&#233;")).toBe("café");
    });

    it("decodes hex numeric entities", () => {
        expect(decodeHtmlEntities("caf&#xe9;")).toBe("café");
        expect(decodeHtmlEntities("caf&#XE9;")).toBe("café");
    });

    it("is case-insensitive for named entities", () => {
        expect(decodeHtmlEntities("Salt &AMP; Pepper")).toBe("Salt & Pepper");
    });

    it("leaves unknown entities untouched", () => {
        expect(decodeHtmlEntities("&unknownentity; stays")).toBe(
            "&unknownentity; stays"
        );
    });

    it("leaves malformed numeric entities untouched", () => {
        expect(decodeHtmlEntities("&#xzzzz; and &#notanumber;")).toBe(
            "&#xzzzz; and &#notanumber;"
        );
    });

    it("returns an empty string for null or undefined", () => {
        expect(decodeHtmlEntities(null)).toBe("");
        expect(decodeHtmlEntities(undefined)).toBe("");
    });

    it("stringifies non-string, non-nullish input", () => {
        expect(decodeHtmlEntities(42)).toBe("42");
        expect(decodeHtmlEntities(true)).toBe("true");
    });

    it("returns an empty string unchanged", () => {
        expect(decodeHtmlEntities("")).toBe("");
    });

    it("leaves plain text without entities unchanged", () => {
        expect(decodeHtmlEntities("Chicken Alfredo")).toBe(
            "Chicken Alfredo"
        );
    });
});
