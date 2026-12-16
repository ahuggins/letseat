const UNICODE_FRACTIONS: Record<string, number> = {
    "¼": 1 / 4,
    "½": 1 / 2,
    "¾": 3 / 4,
    "⅓": 1 / 3,
    "⅔": 2 / 3,
    "⅕": 1 / 5,
    "⅖": 2 / 5,
    "⅗": 3 / 5,
    "⅘": 4 / 5,
    "⅙": 1 / 6,
    "⅚": 5 / 6,
    "⅛": 1 / 8,
    "⅜": 3 / 8,
    "⅝": 5 / 8,
    "⅞": 7 / 8,
};

const FRACTION_CHARS = Object.keys(UNICODE_FRACTIONS).join("");

// A single quantity: "2 1/4", "1/2", "2.5", "2", "½", "1 ½"
const QUANTITY_SOURCE = `\\d+\\s+\\d+/\\d+|\\d+/\\d+|\\d+\\.\\d+|\\d+\\s+[${FRACTION_CHARS}]|[${FRACTION_CHARS}]|\\d+`;

// Matches a leading quantity at the start of a string.
const LEADING_QUANTITY_RE = new RegExp(`^(?:${QUANTITY_SOURCE})`);

// Matches a range separator directly after a leading quantity: "-", en/em
// dash, or the word "to" (e.g. "5-10 grams", "8 to 10 oz").
const RANGE_SEPARATOR_RE = /^\s*(-|–|—|to)\s*/i;

// Cooking measurement units only. Deliberately excludes time (minutes,
// hours), temperature (°F, degrees) and size (inch, cm) units so oven
// temps, bake times and pan sizes in recipe directions never get scaled.
const UNIT_SOURCE =
    "tablespoons?|tbsps?|tbsp\\.|teaspoons?|tsps?|tsp\\.|cups?|" +
    "ounces?|oz\\.?|pounds?|lbs?\\.?|" +
    "kilograms?|kgs?|grams?|g\\.?|" +
    "milliliters?|millilitres?|mls?|liters?|litres?|l\\.?|" +
    "gallons?|gals?|quarts?|qts?|pints?|pts?|" +
    "pinch(?:es)?|dash(?:es)?|cloves?|slices?|sticks?|cans?|packages?|heads?|bunches?";

// Matches a quantity (or range) immediately followed by a whitelisted
// cooking unit anywhere in a string, e.g. "2 cups", "5-10 grams",
// "8 to 10 oz". Captures: 1=first quantity, 2=range separator (optional),
// 3=second quantity (optional), 4=spacing before unit, 5=unit text.
const RECIPE_QUANTITY_RE = new RegExp(
    `(${QUANTITY_SOURCE})(?:(\\s*(?:-|–|—|\\bto\\b)\\s*)(${QUANTITY_SOURCE}))?(\\s*)\\b(${UNIT_SOURCE})\\b`,
    "gi",
);

function parseQuantityToken(token: string): number | null {
    const trimmed = token.trim();

    if (trimmed.length === 1 && UNICODE_FRACTIONS[trimmed] !== undefined) {
        return UNICODE_FRACTIONS[trimmed];
    }

    const wholePlusUnicodeMatch = trimmed.match(
        new RegExp(`^(\\d+)\\s+([${FRACTION_CHARS}])$`),
    );
    if (wholePlusUnicodeMatch) {
        return (
            Number(wholePlusUnicodeMatch[1]) +
            UNICODE_FRACTIONS[wholePlusUnicodeMatch[2]]
        );
    }

    const mixedMatch = trimmed.match(/^(\d+)\s+(\d+)\/(\d+)$/);
    if (mixedMatch) {
        return (
            Number(mixedMatch[1]) + Number(mixedMatch[2]) / Number(mixedMatch[3])
        );
    }

    const fractionMatch = trimmed.match(/^(\d+)\/(\d+)$/);
    if (fractionMatch) {
        return Number(fractionMatch[1]) / Number(fractionMatch[2]);
    }

    if (/^\d+(\.\d+)?$/.test(trimmed)) {
        return Number(trimmed);
    }

    return null;
}

const NICE_FRACTIONS: Array<[number, string]> = [
    [1 / 8, "1/8"],
    [1 / 4, "1/4"],
    [1 / 3, "1/3"],
    [3 / 8, "3/8"],
    [1 / 2, "1/2"],
    [5 / 8, "5/8"],
    [2 / 3, "2/3"],
    [3 / 4, "3/4"],
    [7 / 8, "7/8"],
];

const EPSILON = 0.01;

export function formatQuantity(value: number): string {
    if (!Number.isFinite(value)) {
        return "";
    }

    const whole = Math.floor(value + EPSILON);
    const remainder = value - whole;

    if (remainder < EPSILON) {
        return String(whole);
    }

    const niceFraction = NICE_FRACTIONS.find(
        ([fractionValue]) => Math.abs(remainder - fractionValue) < EPSILON,
    );

    if (niceFraction) {
        const [, label] = niceFraction;
        return whole > 0 ? `${whole} ${label}` : label;
    }

    const rounded = Math.round(value * 100) / 100;
    return String(rounded);
}

/**
 * Scales the quantity (or quantity range, e.g. "5-10" / "8 to 10") at the
 * start of `text`, leaving the rest of the string untouched. Returns null
 * if `text` has no recognizable leading quantity.
 */
function scaleLeadingQuantity(text: string, multiplier: number): string | null {
    const firstMatch = text.match(LEADING_QUANTITY_RE);
    if (!firstMatch) {
        return null;
    }

    const firstValue = parseQuantityToken(firstMatch[0]);
    if (firstValue === null) {
        return null;
    }

    const afterFirst = text.slice(firstMatch[0].length);
    const scaledFirst = formatQuantity(firstValue * multiplier);

    const separatorMatch = afterFirst.match(RANGE_SEPARATOR_RE);
    if (separatorMatch) {
        const afterSeparator = afterFirst.slice(separatorMatch[0].length);
        const secondMatch = afterSeparator.match(LEADING_QUANTITY_RE);
        const secondValue = secondMatch
            ? parseQuantityToken(secondMatch[0])
            : null;

        if (secondMatch && secondValue !== null) {
            const scaledSecond = formatQuantity(secondValue * multiplier);
            return (
                scaledFirst +
                separatorMatch[0] +
                scaledSecond +
                afterSeparator.slice(secondMatch[0].length)
            );
        }
    }

    return scaledFirst + afterFirst;
}

/**
 * Scales the leading numeric quantity (or range) in free-text ingredient
 * strings (e.g. "1 1/2 cups flour" -> "3 cups flour" at 2x,
 * "5-10 grams salt" -> "10-20 grams salt" at 2x). Text with no
 * recognizable leading quantity (e.g. "pinch of salt") is left unchanged.
 */
export function scaleIngredientText(text: string, multiplier: number): string {
    if (multiplier === 1) {
        return text;
    }

    return scaleLeadingQuantity(text, multiplier) ?? text;
}

export function scaleAmount(
    amount: number | string | null | undefined,
    multiplier: number,
): string | number | null | undefined {
    if (amount === null || amount === undefined || amount === "") {
        return amount;
    }

    if (multiplier === 1) {
        return amount;
    }

    const scaled = scaleLeadingQuantity(String(amount), multiplier);
    return scaled ?? amount;
}

/**
 * Scales every quantity + cooking-unit pair found anywhere in free-form
 * recipe text (e.g. direction steps), such as "stir in 2 cups flour and
 * 1/2 tsp salt" -> "stir in 4 cups flour and 1 tsp salt" at 2x.
 *
 * Only whitelisted cooking units (cups, tbsp, grams, etc.) are matched, so
 * unrelated numbers in the text — oven temps, bake times, pan sizes,
 * step/serving counts — are left untouched by design.
 */
export function scaleRecipeText(
    text: string | null | undefined,
    multiplier: number,
): string {
    if (!text) {
        return text ?? "";
    }

    if (multiplier === 1) {
        return text;
    }

    return text.replace(
        RECIPE_QUANTITY_RE,
        (full, q1: string, sep: string | undefined, q2: string | undefined, spacing: string, unit: string) => {
            const v1 = parseQuantityToken(q1);
            if (v1 === null) {
                return full;
            }

            const scaled1 = formatQuantity(v1 * multiplier);

            if (sep && q2) {
                const v2 = parseQuantityToken(q2);
                if (v2 !== null) {
                    return `${scaled1}${sep}${formatQuantity(v2 * multiplier)}${spacing}${unit}`;
                }
            }

            return `${scaled1}${spacing}${unit}`;
        },
    );
}
