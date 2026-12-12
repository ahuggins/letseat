<?php

namespace App\Actions\RecipeHtml;

use Spekulatius\PHPScraper\PHPScraper as Scraper;
use Symfony\Component\DomCrawler\Crawler;

/**
 * Pulls structure from Tasty Recipes cards. Unlike WP Recipe Maker, a Tasty
 * Recipes page can embed multiple independent recipe cards (e.g. a dish
 * plus a separate sauce/component recipe), and the page's JSON-LD often
 * only describes one of them. Every extraction fails silently to an empty
 * result so a selector miss never breaks the scrape.
 */
class TastyRecipeParser
{
    use MatchesHtmlClasses;

    public function __construct(private Scraper $scraper) {}

    public static function detected(Scraper $scraper): bool
    {
        return self::classMatch($scraper, 'div', 'tasty-recipes')->count() > 0;
    }

    /**
     * $jsonLdRecipeName is the name of the Recipe JSON-LD already captured,
     * used to work out which HTML card (if more than one) it corresponds to
     * so the other card(s) can be surfaced as additional_recipes instead of
     * silently dropped.
     */
    public function extract(?string $jsonLdRecipeName): array
    {
        $cards = $this->parseCards();

        if ($cards === []) {
            return [
                'plugin' => 'tasty-recipes',
                'ingredient_groups' => null,
                'notes' => null,
                'additional_recipes' => [],
            ];
        }

        $primaryIndex = $this->matchPrimaryCardIndex($cards, $jsonLdRecipeName);
        $primary = $cards[$primaryIndex];
        $additional = array_values(array_diff_key($cards, [$primaryIndex => true]));

        return [
            'plugin' => 'tasty-recipes',
            'ingredient_groups' => $primary['ingredients'] !== [] ? [[
                'group' => null,
                'items' => $primary['ingredients'],
            ]] : null,
            'notes' => $primary['notes'] !== [] ? $primary['notes'] : null,
            'equipment' => $primary['equipment'] !== [] ? $primary['equipment'] : null,
            'additional_recipes' => $additional,
        ];
    }

    private function matchPrimaryCardIndex(array $cards, ?string $jsonLdRecipeName): int
    {
        if (count($cards) === 1 || $jsonLdRecipeName === null) {
            return 0;
        }

        $target = strtolower(trim($jsonLdRecipeName));

        foreach ($cards as $index => $card) {
            if (strtolower((string) $card['name']) === $target) {
                return $index;
            }
        }

        return 0;
    }

    private function parseCards(): array
    {
        try {
            $cards = self::classMatch($this->scraper, 'div', 'tasty-recipes');
        } catch (\Throwable) {
            return [];
        }

        return $cards->each(fn (Crawler $card): array => $this->parseCard($card));
    }

    private function parseCard(Crawler $card): array
    {
        return [
            'name' => $this->cardTitle($card),
            'ingredients' => $this->cardIngredients($card),
            'instructions' => $this->cardInstructions($card),
            'notes' => $this->cardNotes($card),
            'equipment' => $this->cardEquipment($card),
        ];
    }

    private function cardTitle(Crawler $card): ?string
    {
        try {
            $title = self::classMatch($card, '*', 'tasty-recipes-title', relative: true);
        } catch (\Throwable) {
            return null;
        }

        return $title->count() > 0 ? $this->cleanText($title->first()->text('')) : null;
    }

    private function cardIngredients(Crawler $card): array
    {
        try {
            $container = self::classMatch($card, 'div', 'tasty-recipes-ingredients-body', relative: true);
        } catch (\Throwable) {
            return [];
        }

        if ($container->count() === 0) {
            return [];
        }

        try {
            $liNodes = $container->filterXPath('.//li');
        } catch (\Throwable) {
            return [];
        }

        return $liNodes->each(fn (Crawler $li): array => $this->parseIngredient($li));
    }

    private function parseIngredient(Crawler $li): array
    {
        $amount = null;
        $unit = null;

        try {
            $amountNode = $li->filterXPath('.//*[@data-amount]');

            if ($amountNode->count() > 0) {
                $amount = $amountNode->first()->attr('data-amount');
                $unit = $amountNode->first()->attr('data-unit');
            }
        } catch (\Throwable) {
            // Leave amount/unit null.
        }

        $name = null;

        try {
            $nameNode = $li->filterXPath('.//strong');

            if ($nameNode->count() > 0) {
                $name = $this->cleanText($nameNode->first()->text(''));
            }
        } catch (\Throwable) {
            // Leave name null.
        }

        return [
            'amount' => $amount !== '' ? $amount : null,
            'unit' => $unit !== '' ? $unit : null,
            'name' => $name,
            'raw' => $this->cleanText($li->text('')),
        ];
    }

    private function cardInstructions(Crawler $card): array
    {
        try {
            $container = self::classMatch($card, 'div', 'tasty-recipes-instructions-body', relative: true);
        } catch (\Throwable) {
            return [];
        }

        if ($container->count() === 0) {
            return [];
        }

        try {
            $items = $container->filterXPath('.//li');
        } catch (\Throwable) {
            return [];
        }

        return array_values(array_filter($items->each(fn (Crawler $li) => $this->cleanText($li->text('')))));
    }

    private function cardNotes(Crawler $card): array
    {
        try {
            $container = self::classMatch($card, 'div', 'tasty-recipes-notes-body', relative: true);
        } catch (\Throwable) {
            return [];
        }

        if ($container->count() === 0) {
            return [];
        }

        try {
            $items = $container->filterXPath('.//p | .//li');
        } catch (\Throwable) {
            return [];
        }

        return array_values(array_filter($items->each(fn (Crawler $node) => $this->cleanText($node->text('')))));
    }

    private function cardEquipment(Crawler $card): array
    {
        try {
            $container = self::classMatch($card, 'div', 'tasty-recipes-equipment', relative: true);
        } catch (\Throwable) {
            return [];
        }

        if ($container->count() === 0) {
            return [];
        }

        try {
            $items = $container->filterXPath('.//li | .//a');
        } catch (\Throwable) {
            return [];
        }

        return array_values(array_filter($items->each(fn (Crawler $node) => $this->cleanText($node->text('')))));
    }
}
