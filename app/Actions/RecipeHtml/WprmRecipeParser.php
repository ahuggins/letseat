<?php

namespace App\Actions\RecipeHtml;

use Spekulatius\PHPScraper\PHPScraper as Scraper;
use Symfony\Component\DomCrawler\Crawler;

/**
 * Pulls structure from a WP Recipe Maker recipe card that isn't present in
 * the page's JSON-LD (ingredient groups, notes). Every extraction fails
 * silently to an empty result so a selector miss never breaks the scrape.
 */
class WprmRecipeParser
{
    use MatchesHtmlClasses;

    public function __construct(private Scraper $scraper) {}

    public static function detected(Scraper $scraper): bool
    {
        return self::classMatch($scraper, 'div', 'wprm-recipe-container')->count() > 0;
    }

    public function extract(): array
    {
        return [
            'plugin' => 'wprm',
            'ingredient_groups' => $this->ingredientGroups(),
            'notes' => $this->notes(),
        ];
    }

    private function ingredientGroups(): array
    {
        try {
            $groups = self::classMatch($this->scraper, 'div', 'wprm-recipe-ingredient-group');
        } catch (\Throwable) {
            return [];
        }

        return $groups->each(fn (Crawler $group): array => $this->parseIngredientGroup($group));
    }

    private function parseIngredientGroup(Crawler $group): array
    {
        $name = null;

        try {
            $nameNode = self::classMatch($group, 'h4', 'wprm-recipe-ingredient-group-name');

            if ($nameNode->count() > 0) {
                $name = $this->cleanText($nameNode->first()->text(''));
            }
        } catch (\Throwable) {
            $name = null;
        }

        try {
            $items = self::classMatch($group, 'li', 'wprm-recipe-ingredient')
                ->each(fn (Crawler $item): array => $this->parseIngredient($item));
        } catch (\Throwable) {
            $items = [];
        }

        return [
            'group' => $name,
            'items' => $items,
        ];
    }

    private function parseIngredient(Crawler $item): array
    {
        return [
            'amount' => $this->partText($item, 'wprm-recipe-ingredient-amount'),
            'unit' => $this->partText($item, 'wprm-recipe-ingredient-unit'),
            'name' => $this->partText($item, 'wprm-recipe-ingredient-name'),
            'notes' => $this->partText($item, 'wprm-recipe-ingredient-notes'),
        ];
    }

    private function partText(Crawler $item, string $class): ?string
    {
        try {
            $found = self::classMatch($item, '*', $class, relative: true);
        } catch (\Throwable) {
            return null;
        }

        if ($found->count() === 0) {
            return null;
        }

        return $this->cleanText($found->first()->text(''));
    }

    private function notes(): array
    {
        try {
            $container = self::classMatch($this->scraper, 'div', 'wprm-recipe-notes');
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

        $notes = [];

        foreach ($items as $itemNode) {
            $li = new Crawler($itemNode);

            if ($this->isCreditOnlyNote($li)) {
                continue;
            }

            $text = $this->cleanText($li->text(''));

            if ($text !== '') {
                $notes[] = $text;
            }
        }

        return $notes;
    }

    private function isCreditOnlyNote(Crawler $li): bool
    {
        $links = $li->filterXPath('.//a');

        if ($links->count() === 0) {
            return false;
        }

        return $this->cleanText($li->text('')) === $this->cleanText($links->first()->text(''));
    }

}
