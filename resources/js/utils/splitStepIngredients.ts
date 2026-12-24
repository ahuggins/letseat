export type StepSegment =
    | { type: "text"; text: string }
    | { type: "list"; lead: string; items: string[] };

// An item that starts with an amount: "3 cloves", "1/2 tsp", "½ cup", "1-2 tsp".
const STARTS_WITH_AMOUNT = /^(?:and\s+)?(?:\d|[¼½¾⅓⅔⅛⅜⅝⅞])/i;
// Same, but allowing a short verb in front: "Add 2 tablespoons butter".
const VERB_THEN_AMOUNT = /^[A-Za-z]+(?:\s+[A-Za-z]+)?\s+(?:\d|[¼½¾⅓⅔⅛⅜⅝⅞])/;
const hasAmount = (item: string, index: number) =>
    STARTS_WITH_AMOUNT.test(item) || (index === 0 && VERB_THEN_AMOUNT.test(item));
const MIN_AMOUNT_ITEMS = 3;
const MAX_SHORT_ITEM_WORDS = 3;

const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

/** Splits a step into sentences without breaking on decimals like "2.5". */
function splitSentences(text: string): string[] {
    return text.split(/(?<=[.!?])\s+(?=[A-Z])/).filter((s) => s.trim() !== "");
}

/** Splits on commas that aren't inside parentheses. */
function splitCommas(sentence: string): string[] {
    const parts: string[] = [];
    let depth = 0;
    let current = "";

    for (const ch of sentence) {
        if (ch === "(") depth++;
        if (ch === ")") depth = Math.max(0, depth - 1);

        if (ch === "," && depth === 0) {
            parts.push(current);
            current = "";
        } else {
            current += ch;
        }
    }
    parts.push(current);

    return parts.map((p) => p.trim()).filter(Boolean);
}

function tidyItem(item: string): string {
    return item
        .replace(/^and\s+/i, "")
        .replace(/[.!?]+$/, "")
        .trim();
}

function listFromSentence(sentence: string): StepSegment | null {
    const parts = splitCommas(sentence);
    const amountIdx = parts
        .map((p, i) => (hasAmount(p, i) ? i : -1))
        .filter((i) => i >= 0);

    if (amountIdx.length < MIN_AMOUNT_ITEMS) return null;

    let start = amountIdx[0];
    let end = amountIdx[amountIdx.length - 1];

    // Pull in short bare items just before the amounts ("..., yogurt, 3 cloves").
    while (start > 0 && wordCount(parts[start - 1]) <= 2) start--;

    // Pull in a trailing short "and the chili flakes" style item.
    if (
        end + 1 < parts.length &&
        /^and\s/i.test(parts[end + 1]) &&
        wordCount(parts[end + 1]) <= MAX_SHORT_ITEM_WORDS + 1
    ) {
        end++;
    }

    const before = parts.slice(0, start);
    const after = parts.slice(end + 1);
    const items = parts.slice(start, end + 1).map(tidyItem);

    // "Add 2 tablespoons butter" -> lead "Add", item "2 tablespoons butter".
    const first = items[0].match(/^(\D{1,30}?)\s+(\d.*|[¼½¾⅓⅔⅛⅜⅝⅞].*)$/);
    let lead = before.join(", ");

    if (first && wordCount(first[1]) <= 2 && STARTS_WITH_AMOUNT.test(first[2])) {
        lead = [...before, first[1]].join(", ");
        items[0] = first[2];
    } else if (before.length > 0) {
        // "toss together the chicken" -> lead "toss together", item "the chicken".
        const last = before[before.length - 1];
        const m = last.match(/^(.*?)\s+(the\s+\S+(?:\s+\S+)?)$/i);

        if (m) {
            lead = [...before.slice(0, -1), m[1]].join(", ");
            items.unshift(m[2]);
        }
    }

    const tail = after.join(", ").replace(/^\s+/, "");

    return {
        type: "list",
        lead: lead ? `${lead}:` : "",
        items: tail ? [...items, tail] : items,
    };
}

/**
 * Breaks a step into text and bulleted ingredient lists. Only a sentence with
 * 3+ comma-separated items that start with an amount becomes a list; all
 * other text is left as is.
 */
export function splitStepIngredients(text: string): StepSegment[] {
    const segments: StepSegment[] = [];
    let buffer: string[] = [];

    const flush = () => {
        if (buffer.length) {
            segments.push({ type: "text", text: buffer.join(" ") });
            buffer = [];
        }
    };

    for (const sentence of splitSentences(text)) {
        const list = listFromSentence(sentence);

        if (list) {
            flush();
            segments.push(list);
        } else {
            buffer.push(sentence);
        }
    }
    flush();

    return segments.length ? segments : [{ type: "text", text }];
}
