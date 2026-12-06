<?php

namespace App\Support\Ingredients;

class IngredientParser
{
    /** Canonical unit => every raw token (lowercase) that means it. Deliberately excludes
     * bare single-letter abbreviations ("t", "T", "c", "g", "l") since those collide with
     * ordinary words and never showed up spelled that way in real recipe data. */
    private const PLAIN_UNITS = [
        'teaspoon' => ['teaspoon', 'teaspoons', 'tsp', 'tsp.', 'tspn'],
        'tablespoon' => ['tablespoon', 'tablespoons', 'tbsp', 'tbsp.', 'tbs', 'tbspn'],
        'cup' => ['cup', 'cups'],
        'ounce' => ['ounce', 'ounces', 'oz', 'oz.'],
        'pound' => ['pound', 'pounds', 'lb', 'lbs', 'lb.', 'lbs.'],
        'gram' => ['gram', 'grams'],
        'kilogram' => ['kilogram', 'kilograms', 'kg', 'kg.'],
        'liter' => ['liter', 'liters', 'litre', 'litres'],
        'milliliter' => ['milliliter', 'milliliters', 'millilitre', 'millilitres', 'ml', 'ml.'],
        'quart' => ['quart', 'quarts', 'qt', 'qts'],
        'pint' => ['pint', 'pints', 'pt', 'pts'],
        'gallon' => ['gallon', 'gallons', 'gal'],
        'pinch' => ['pinch', 'pinches'],
        'dash' => ['dash', 'dashes'],
        'handful' => ['handful', 'handfuls'],
        'head' => ['head', 'heads'],
        'bulb' => ['bulb', 'bulbs'],
        'sprig' => ['sprig', 'sprigs'],
        'stalk' => ['stalk', 'stalks'],
        'slice' => ['slice', 'slices'],
        'wedge' => ['wedge', 'wedges'],
        'can' => ['can', 'cans'],
        'package' => ['package', 'packages', 'pkg', 'pkgs'],
        'box' => ['box', 'boxes'],
        'bag' => ['bag', 'bags'],
        'stick' => ['stick', 'sticks'],
        'piece' => ['piece', 'pieces'],
    ];

    /** Words that only ever describe size, never a unit or an ingredient on their own. */
    private const SIZE_WORDS = ['small', 'medium', 'large'];

    /** Unit words that are also, on their own, a completely different real ingredient
     * (garlic "cloves" vs. the spice; celery "ribs" vs. pork ribs). Only treated as a unit
     * when the companion word appears elsewhere in the same line. */
    private const AMBIGUOUS_UNITS = [
        'clove' => ['tokens' => ['clove', 'cloves'], 'companion' => 'garlic'],
        'rib' => ['tokens' => ['rib', 'ribs'], 'companion' => 'celery'],
    ];

    /** "leaf"/"leaves" compound ingredient names where the word is part of the name itself
     * and must never be stripped as a unit. */
    private const LEAF_COMPOUND_NAMES = [
        'bay leaf' => 'bay leaf',
        'bay leaves' => 'bay leaf',
        'curry leaf' => 'curry leaves',
        'curry leaves' => 'curry leaves',
    ];

    /** Plant names where "leaf"/"leaves" is safe to strip as a unit, leaving just the plant. */
    private const LEAF_STRIPABLE_PREFIXES = ['mint', 'basil', 'thyme', 'parsley', 'sage', 'cilantro'];

    private const UNICODE_FRACTIONS = [
        '¼' => 0.25, '½' => 0.5, '¾' => 0.75,
        '⅓' => 1 / 3, '⅔' => 2 / 3,
        '⅛' => 0.125, '⅜' => 0.375, '⅝' => 0.625, '⅞' => 0.875,
    ];

    private const PREP_PHRASES = [
        'finely chopped', 'roughly chopped', 'thinly sliced', 'coarsely chopped',
        'chopped', 'sliced', 'minced', 'crushed', 'diced', 'grated', 'pressed',
        'peeled', 'halved', 'quartered', 'cubed', 'torn', 'drained', 'rinsed',
        'trimmed', 'seeded', 'cored', 'zested', 'juiced', 'melted', 'softened',
        'more to taste', 'to taste', 'for garnish', 'for serving', 'optional',
    ];

    public static function parse(string $raw): ParsedIngredient
    {
        $decoded = html_entity_decode($raw, ENT_QUOTES | ENT_HTML5);
        $decoded = trim(preg_replace('/\s+/u', ' ', $decoded) ?? $decoded);

        if ($decoded === '') {
            return new ParsedIngredient($raw, '', null, null, null, null);
        }

        $working = preg_replace('/^optional(?:\s+\w+)?\s*:\s*/iu', '', $decoded) ?? $decoded;
        $working = ltrim($working);

        [$quantity, $minQuantity, $maxQuantity, $working] = self::extractLeadingQuantity($working);

        $unit = null;

        if ($quantity === null) {
            [$unit, $working] = self::extractLeadingMeasureWord($working);
        }

        $working = self::stripLeadingSizeWord($working);

        // Strip trailing noise (parenthetical asides, "finely chopped", etc.) before looking
        // for a unit at the end of the string - otherwise it hides the real last word, e.g.
        // "garlic cloves, roughly chopped" would check "chopped" instead of "cloves".
        $working = self::stripTrailingParens($working);
        $working = self::stripTrailingPrepPhrases($working);

        if ($unit === null) {
            [$unit, $working] = self::extractPlainUnit($working);
        }

        if ($unit === null) {
            [$unit, $working] = self::extractAmbiguousUnit($working);
        }

        if ($unit === null) {
            [$unit, $working] = self::extractLeafUnit($working);
        }

        $working = trim($working, " \t\n\r\0\x0B,-*");
        $working = trim(preg_replace('/\s+/u', ' ', $working) ?? $working);

        $name = $working !== '' ? $working : $decoded;

        return new ParsedIngredient($raw, $name, $quantity, $minQuantity, $maxQuantity, $unit);
    }

    /**
     * @return array{0: ?float, 1: ?float, 2: ?float, 3: string}
     */
    private static function extractLeadingQuantity(string $working): array
    {
        $number = '(?:\d+\s*(?:[¼½¾⅓⅔⅛⅜⅝⅞]|\d+\/\d+)|[¼½¾⅓⅔⅛⅜⅝⅞]|\d+\.\d+|\d+\/\d+|\d+)';

        $pattern = '/^(?<min>'.$number.')\s*(?:(?:-|–|—|\bto\b)\s*(?<max>'.$number.'))?\s*/u';

        if (! preg_match($pattern, $working, $matches)) {
            return [null, null, null, $working];
        }

        $min = self::parseNumberToken($matches['min']);
        $max = isset($matches['max']) && $matches['max'] !== '' ? self::parseNumberToken($matches['max']) : $min;
        $quantity = ($min + $max) / 2;
        $rest = substr($working, strlen($matches[0]));

        return [$quantity, $min, $max, ltrim($rest)];
    }

    private static function parseNumberToken(string $token): float
    {
        $token = trim($token);

        if (str_contains($token, ' ')) {
            [$whole, $fraction] = array_map('trim', explode(' ', $token, 2));

            return self::parseNumberToken($whole) + self::parseNumberToken($fraction);
        }

        if (isset(self::UNICODE_FRACTIONS[$token])) {
            return self::UNICODE_FRACTIONS[$token];
        }

        // A digit immediately followed by a unicode fraction with no space, e.g. "1½".
        foreach (self::UNICODE_FRACTIONS as $char => $value) {
            if (str_ends_with($token, $char)) {
                $whole = substr($token, 0, -strlen($char));

                return ($whole === '' ? 0 : (float) $whole) + $value;
            }
        }

        if (str_contains($token, '/')) {
            [$numerator, $denominator] = array_map('trim', explode('/', $token, 2));

            return (float) $denominator === 0.0 ? 0.0 : ((float) $numerator / (float) $denominator);
        }

        return (float) $token;
    }

    /**
     * @return array{0: ?string, 1: string}
     */
    private static function extractLeadingMeasureWord(string $working): array
    {
        $firstWord = self::firstWord($working);
        $normalized = mb_strtolower(rtrim($firstWord, '.'));

        foreach (self::PLAIN_UNITS as $canonical => $tokens) {
            if (! in_array($normalized, $tokens, true)) {
                continue;
            }

            // Only measure words that make sense with an implicit quantity of one.
            if (! in_array($canonical, ['pinch', 'dash', 'handful'], true)) {
                continue;
            }

            return [$canonical, self::stripLeadingWordAndOf($working, $firstWord)];
        }

        return [null, $working];
    }

    private static function stripLeadingSizeWord(string $working): string
    {
        $firstWord = self::firstWord($working);
        $normalized = mb_strtolower($firstWord);

        if (in_array($normalized, self::SIZE_WORDS, true)) {
            return ltrim(substr($working, strlen($firstWord)));
        }

        return $working;
    }

    /**
     * @return array{0: ?string, 1: string}
     */
    private static function extractPlainUnit(string $working): array
    {
        $firstWord = mb_strtolower(rtrim(self::firstWord($working), '.'));
        $lastWord = mb_strtolower(rtrim(self::lastWord($working), '.,'));

        foreach (self::PLAIN_UNITS as $canonical => $tokens) {
            if (in_array($firstWord, $tokens, true)) {
                return [$canonical, self::stripLeadingWordAndOf($working, self::firstWord($working))];
            }

            // Units like "bulb" or "stalk" show up after the noun just as often as before it,
            // e.g. "garlic bulb" and "celery stalks" alongside "head garlic".
            if (in_array($lastWord, $tokens, true)) {
                return [$canonical, self::stripTrailingWord($working)];
            }
        }

        return [null, $working];
    }

    /**
     * @return array{0: ?string, 1: string}
     */
    private static function extractAmbiguousUnit(string $working): array
    {
        $firstWord = mb_strtolower(rtrim(self::firstWord($working), '.'));
        $lastWord = mb_strtolower(rtrim(self::lastWord($working), '.,'));
        $haystack = mb_strtolower($working);

        foreach (self::AMBIGUOUS_UNITS as $canonical => $rule) {
            if (! str_contains($haystack, $rule['companion'])) {
                continue;
            }

            if (in_array($firstWord, $rule['tokens'], true)) {
                return [$canonical, self::stripLeadingWordAndOf($working, self::firstWord($working))];
            }

            if (in_array($lastWord, $rule['tokens'], true)) {
                return [$canonical, self::stripTrailingWord($working)];
            }
        }

        return [null, $working];
    }

    /**
     * @return array{0: ?string, 1: string}
     */
    private static function extractLeafUnit(string $working): array
    {
        $normalized = mb_strtolower(trim($working));

        foreach (self::LEAF_COMPOUND_NAMES as $phrase => $canonicalName) {
            // Match the phrase anywhere (e.g. "fresh curry leaves", "30 dried curry leaves")
            // so a leading descriptor doesn't hide it; the descriptor itself is dropped.
            if (preg_match('/(?:^|\s)'.preg_quote($phrase, '/').'(?:\s|,|$)/iu', $normalized)) {
                // Keep the compound name itself; it is the ingredient, not a unit + name.
                return [null, $canonicalName];
            }
        }

        $lastWord = mb_strtolower(rtrim(self::lastWord($working), '.,'));

        if (! in_array($lastWord, ['leaf', 'leaves'], true)) {
            return [null, $working];
        }

        $withoutLeafWord = trim(self::stripTrailingWord($working));
        $precedingWord = mb_strtolower(self::lastWord($withoutLeafWord));

        if (in_array($precedingWord, self::LEAF_STRIPABLE_PREFIXES, true)) {
            return ['leaf', $withoutLeafWord];
        }

        // Unknown plant name paired with leaf/leaves: safer to leave the phrase intact
        // than to guess, so it still reads correctly even if it won't combine with anything.
        return [null, $working];
    }

    private static function stripTrailingParens(string $s): string
    {
        $s = rtrim($s);

        for ($i = 0; $i < 3; $i++) {
            if (! str_ends_with($s, ')')) {
                break;
            }

            $depth = 0;
            $start = null;

            for ($pos = strlen($s) - 1; $pos >= 0; $pos--) {
                $char = $s[$pos];

                if ($char === ')') {
                    $depth++;
                } elseif ($char === '(') {
                    $depth--;

                    if ($depth === 0) {
                        $start = $pos;
                        break;
                    }
                }
            }

            if ($start === null) {
                break;
            }

            $s = rtrim(substr($s, 0, $start));
        }

        return $s;
    }

    private static function stripTrailingPrepPhrases(string $s): string
    {
        $phrases = implode('|', array_map(
            fn (string $phrase) => preg_quote($phrase, '/'),
            self::PREP_PHRASES,
        ));

        $pattern = '/\s*[,\-]?\s*(?:'.$phrases.')\s*\*?\s*$/iu';

        for ($i = 0; $i < 3; $i++) {
            $stripped = preg_replace($pattern, '', $s);

            if ($stripped === $s) {
                break;
            }

            $s = rtrim($stripped ?? $s);
        }

        return $s;
    }

    private static function firstWord(string $s): string
    {
        $trimmed = ltrim($s);

        return $trimmed === '' ? '' : strtok($trimmed, " \t\n\r");
    }

    private static function lastWord(string $s): string
    {
        $trimmed = rtrim($s);
        $pos = strrpos($trimmed, ' ');

        return $pos === false ? $trimmed : substr($trimmed, $pos + 1);
    }

    private static function stripLeadingWordAndOf(string $working, string $word): string
    {
        $rest = ltrim(substr($working, strlen($word)));
        $rest = preg_replace('/^of\s+/iu', '', $rest) ?? $rest;

        return ltrim($rest);
    }

    private static function stripTrailingWord(string $working): string
    {
        $trimmed = rtrim($working);
        $pos = strrpos($trimmed, ' ');

        return $pos === false ? '' : rtrim(substr($trimmed, 0, $pos));
    }
}
