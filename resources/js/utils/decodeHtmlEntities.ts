const NAMED_ENTITY_MAP: Record<string, string> = {
    amp: "&",
    quot: '"',
    apos: "'",
    lt: "<",
    gt: ">",
    nbsp: " ",
};

function decodeWithoutDom(value: string): string {
    return value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity) => {
        const normalized = String(entity).toLowerCase();

        if (normalized.startsWith("#x")) {
            const codePoint = Number.parseInt(normalized.slice(2), 16);
            return Number.isFinite(codePoint)
                ? String.fromCodePoint(codePoint)
                : match;
        }

        if (normalized.startsWith("#")) {
            const codePoint = Number.parseInt(normalized.slice(1), 10);
            return Number.isFinite(codePoint)
                ? String.fromCodePoint(codePoint)
                : match;
        }

        return NAMED_ENTITY_MAP[normalized] ?? match;
    });
}

export default function decodeHtmlEntities(value: unknown): string {
    if (typeof value !== "string") {
        return value == null ? "" : String(value);
    }

    if (typeof document === "undefined") {
        return decodeWithoutDom(value);
    }

    const textarea = document.createElement("textarea");
    textarea.innerHTML = value;

    return textarea.value;
}
