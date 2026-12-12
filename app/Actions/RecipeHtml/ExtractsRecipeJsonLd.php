<?php

namespace App\Actions\RecipeHtml;

use App\Exceptions\Recipe\RecipeScrapeBlockedException;
use App\Exceptions\Recipe\RecipeSchemaNotFoundException;
use Spekulatius\PHPScraper\PHPScraper as Scraper;
use Symfony\Component\DomCrawler\Crawler;

trait ExtractsRecipeJsonLd
{
    /**
     * Scans a loaded Scraper's DOM for a Recipe JSON-LD node, runs HTML
     * plugin enrichment (WPRM/Tasty) against the same DOM, and returns the
     * result shape shared by URL-based and pasted-HTML-based imports.
     */
    private function extractFromScraper(Scraper $scraper, string $url): array
    {
        $what = $scraper->filter("//*[@type='application/ld+json']")->reduce(function (Crawler $node): bool {
            $raw = trim($node->text(''));

            if ($raw === '') {
                return false;
            }

            $content = json_decode($raw);

            if (! $content) {
                return false;
            }

            $content = is_object($content) && property_exists($content, '@graph')
                ? $content->{'@graph'}
                : $content;

            if (is_array($content)) {
                foreach ($content as $entry) {
                    if ($this->isRecipeNode($entry)) {
                        return true;
                    }
                }

                return false;
            }

            return $this->isRecipeNode($content);
        });

        if ($what->count() === 0) {
            $pageTitle = '';
            $pageBodyText = '';

            try {
                $pageTitle = trim($scraper->filter('//title')->text(''));
            } catch (\Throwable) {
                // Ignore title extraction errors.
            }

            try {
                $pageBodyText = strtolower($scraper->filter('//body')->text(''));
            } catch (\Throwable) {
                // Ignore body extraction errors.
            }

            $lowerTitle = strtolower($pageTitle);

            if (
                str_contains($lowerTitle, 'just a moment')
                || str_contains($pageBodyText, 'enable javascript and cookies to continue')
                || str_contains($pageBodyText, 'cloudflare')
            ) {
                throw new RecipeScrapeBlockedException('This site blocks automated recipe scraping (Cloudflare challenge).');
            }

            if (
                str_contains($lowerTitle, 'access denied')
                || str_contains($lowerTitle, 'access to this page has been denied')
                || str_contains($pageBodyText, 'access denied')
            ) {
                throw new RecipeScrapeBlockedException('This site blocked the scrape request (access denied).');
            }

            throw new RecipeSchemaNotFoundException('This page does not include recipe schema (JSON-LD) data. It may not use structured recipe markup, or may not be a recipe page.');
        }

        $json = $what->text();

        $data = $scraper->parseJson($json);

        $result = $this->buildResult($data, $url);

        $result['html_extract'] = $this->extractHtmlEnrichment($scraper, $result['name'] ?? null);

        return $result;
    }

    /**
     * Builds the result shape directly from an already-decoded JSON-LD
     * array, with no DOM available (used for pasted raw JSON-LD, where
     * there's no page to run HTML plugin enrichment against).
     */
    private function buildResult(array $data, string $url): array
    {
        $recipeMeta = $this->findRecipeNode($data);

        if ($recipeMeta === null) {
            throw new RecipeSchemaNotFoundException('Found recipe schema markup but could not locate a Recipe node inside it.');
        }

        return [
            'url' => $url,
            'name' => $recipeMeta['name'] ?? null,
            'ingredients' => json_encode($recipeMeta['recipeIngredient'] ?? []),
            'directions' => json_encode($recipeMeta['recipeInstructions'] ?? []),
            'content' => json_encode($data),
            'nutrition' => array_key_exists('nutrition', $recipeMeta) ? json_encode($recipeMeta['nutrition']) : json_encode(''),
        ];
    }

    /**
     * JSON-LD can represent the Recipe node three ways: as the top-level
     * object itself, nested in a top-level object's `@graph` array, or as
     * one entry in a bare top-level array of nodes (e.g. America's Test
     * Kitchen emits `[{WebPage}, {Recipe}]` with no wrapping object at all).
     */
    private function findRecipeNode(array $data): ?array
    {
        if (array_key_exists('@graph', $data) && is_array($data['@graph'])) {
            return $this->searchNodesForRecipe($data['@graph']);
        }

        if (array_is_list($data)) {
            return $this->searchNodesForRecipe($data);
        }

        if ($this->looksLikeRecipeType($data['@type'] ?? null)) {
            return $data;
        }

        return null;
    }

    private function searchNodesForRecipe(array $nodes): ?array
    {
        foreach ($nodes as $node) {
            if (is_array($node) && $this->looksLikeRecipeType($node['@type'] ?? null)) {
                return $node;
            }
        }

        return null;
    }

    private function looksLikeRecipeType(mixed $type): bool
    {
        if (is_string($type)) {
            return $type === 'Recipe';
        }

        if (is_array($type)) {
            return in_array('Recipe', $type, true);
        }

        return false;
    }

    private function extractHtmlEnrichment(Scraper $scraper, ?string $recipeName): ?array
    {
        try {
            if (WprmRecipeParser::detected($scraper)) {
                return (new WprmRecipeParser($scraper))->extract();
            }

            if (TastyRecipeParser::detected($scraper)) {
                return (new TastyRecipeParser($scraper))->extract($recipeName);
            }
        } catch (\Throwable) {
            return null;
        }

        return null;
    }

    private function isRecipeNode(mixed $node): bool
    {
        if (! is_object($node)) {
            return false;
        }

        if (! property_exists($node, '@type')) {
            return false;
        }

        $type = $node->{'@type'};

        if (is_string($type)) {
            return $type === 'Recipe';
        }

        if (is_array($type)) {
            return in_array('Recipe', $type, true);
        }

        return false;
    }
}
