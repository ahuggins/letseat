<?php

namespace App\Support\Ingredients;

class IngredientCombiner
{
    /**
     * Merge entries whose canonical name and unit match exactly, summing their quantities.
     * Deliberately does not attempt unit conversion (e.g. cups + mL): entries with the same
     * name but a different unit are kept separate rather than silently guessing at math.
     *
     * @param  ParsedIngredient[]  $ingredients
     * @return ParsedIngredient[]
     */
    public static function combine(array $ingredients): array
    {
        $combined = [];

        foreach ($ingredients as $ingredient) {
            $key = $ingredient->combineKey();

            $combined[$key] = isset($combined[$key])
                ? self::merge($combined[$key], $ingredient)
                : $ingredient;
        }

        return array_values($combined);
    }

    private static function merge(ParsedIngredient $a, ParsedIngredient $b): ParsedIngredient
    {
        return new ParsedIngredient(
            raw: $a->raw."\n".$b->raw,
            name: $a->name,
            quantity: self::sumNullable($a->quantity, $b->quantity),
            minQuantity: self::sumNullable($a->minQuantity, $b->minQuantity),
            maxQuantity: self::sumNullable($a->maxQuantity, $b->maxQuantity),
            unit: $a->unit,
        );
    }

    private static function sumNullable(?float $a, ?float $b): ?float
    {
        if ($a === null || $b === null) {
            return null;
        }

        return $a + $b;
    }
}
