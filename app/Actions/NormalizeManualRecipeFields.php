<?php

namespace App\Actions;

use Illuminate\Support\Str;

/**
 * Builds the same display-ready shape NormalizeRecipeData produces, but
 * from hand-typed form fields instead of scraped JSON-LD (e.g. copying a
 * recipe out of a physical cookbook, where there's no structured markup
 * to parse at all).
 */
class NormalizeManualRecipeFields
{
    public function normalize(array $fields): array
    {
        $name = trim((string) ($fields['name'] ?? ''));
        $source = trim((string) ($fields['source'] ?? ''));
        $category = $this->nullableString($fields['category'] ?? null);
        $cuisine = $this->nullableString($fields['cuisine'] ?? null);
        $ingredients = $this->linesToArray($fields['ingredients'] ?? null);
        $directions = $this->linesToArray($fields['directions'] ?? null);
        $notes = $this->linesToArray($fields['notes'] ?? null);

        $content = [
            '@context' => 'https://schema.org',
            '@type' => 'Recipe',
            'name' => $name,
            'recipeIngredient' => $ingredients,
            'recipeInstructions' => array_map(
                fn (string $step) => ['@type' => 'HowToStep', 'text' => $step],
                $directions,
            ),
            'recipeCategory' => $category,
            'recipeCuisine' => $cuisine,
        ];

        return [
            'lookup_key' => $source !== '' ? $source : 'manual://'.Str::uuid(),
            'name' => $this->decodeEntities($name),
            'site_domain' => '',
            'site_name' => $this->decodeEntities($source !== '' ? $source : 'Manual Entry'),
            'site_link' => null,
            'description' => null,
            'content' => $content,
            'image' => null,
            'ingredients' => $this->decodeEntities($ingredients),
            'directions' => $this->decodeEntities($directions),
            'nutrition' => [],
            'category' => $this->decodeEntities($category),
            'cuisine' => $this->decodeEntities($cuisine),
            'ingredient_groups' => null,
            'notes' => $notes !== [] ? $this->decodeEntities($notes) : null,
            'scraper_version' => NormalizeRecipeData::VERSION,
            'raw_data' => [
                'source_type' => 'manual_fields',
                'fields' => $fields,
                'scraper_version' => NormalizeRecipeData::VERSION,
                'scraped_at' => now()->toIso8601String(),
            ],
        ];
    }

    private function nullableString(mixed $value): ?string
    {
        $trimmed = trim((string) $value);

        return $trimmed !== '' ? $trimmed : null;
    }

    private function linesToArray(mixed $value): array
    {
        if (! is_string($value) || trim($value) === '') {
            return [];
        }

        $lines = preg_split('/\r\n|\r|\n/', $value);

        return array_values(array_filter(
            array_map('trim', $lines),
            fn (string $line) => $line !== '',
        ));
    }

    private function decodeEntities(mixed $value): mixed
    {
        if (is_string($value)) {
            return html_entity_decode($value, ENT_QUOTES | ENT_HTML5, 'UTF-8');
        }

        if (is_array($value)) {
            return array_map(fn ($item) => $this->decodeEntities($item), $value);
        }

        return $value;
    }
}
