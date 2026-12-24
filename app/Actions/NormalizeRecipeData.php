<?php

namespace App\Actions;

/**
 * Turns a raw scrape capture (JSON-LD content + optional HTML enrichment)
 * into the flat, display-ready shape NewRecipe stores. Pure/no I/O, so it
 * can be re-run against a stored raw_data payload without re-scraping.
 */
class NormalizeRecipeData
{
    public const VERSION = '2026-12-12';

    public function normalize(array $data, string $fallbackUrl): array
    {
        $content = json_decode((string) $data['content'], true);
        $content = is_array($content) ? $content : [];
        $htmlExtract = $data['html_extract'] ?? null;

        $ingredients = $this->decodeToArray($data['ingredients'] ?? null);
        $directions = $this->standardDirectionsToArray(json_decode((string) ($data['directions'] ?? '')));
        $nutrition = $this->decodeNutrition($data['nutrition'] ?? null);

        [$siteDomain, $siteName] = $this->getWebsite($content, $fallbackUrl);
        [$description, $siteLink] = $this->getWebPage($content);

        return [
            'name' => $this->decodeEntities($data['name'] ?? ''),
            'site_domain' => $siteDomain,
            'site_name' => $this->decodeEntities($siteName),
            'site_link' => $siteLink,
            'description' => $this->decodeEntities($description),
            'content' => $content,
            'image' => $this->getThumbnail($content),
            'ingredients' => $this->decodeEntities($ingredients),
            'directions' => $this->decodeEntities($directions),
            'nutrition' => $nutrition,
            'category' => $this->decodeEntities($this->getCategory($content)),
            'cuisine' => $this->decodeEntities($this->getCuisine($content)),
            'ingredient_groups' => $this->decodeEntities($this->normalizeIngredientGroups($htmlExtract)),
            'notes' => $this->decodeEntities($this->normalizeNotes($htmlExtract)),
            'scraper_version' => self::VERSION,
            'raw_data' => [
                'json_ld' => $content,
                'html_extract' => $htmlExtract,
                'scraper_version' => self::VERSION,
                'scraped_at' => now()->toIso8601String(),
            ],
        ];
    }

    /**
     * JSON-LD text fields (ingredients, directions, name, etc.) sometimes
     * carry raw HTML entities (e.g. "&frac12;", "&#8217;") straight from
     * the source site's markup. Recursively decodes any string found in
     * $value, leaving other types untouched.
     */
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

    private function normalizeIngredientGroups(?array $htmlExtract): ?array
    {
        $groups = $htmlExtract['ingredient_groups'] ?? null;

        return is_array($groups) && $groups !== [] ? $groups : null;
    }

    private function normalizeNotes(?array $htmlExtract): ?array
    {
        $notes = $htmlExtract['notes'] ?? null;

        return is_array($notes) && $notes !== [] ? $notes : null;
    }

    private function getCategory(mixed $data): ?string
    {
        $d = (array) $data;

        if (array_key_exists('@graph', $d) && is_array($d['@graph'])) {
            foreach ($d['@graph'] as $node) {
                $arr = (array) $node;
                $nodeType = $arr['@type'] ?? null;
                $isRecipe = $nodeType === 'Recipe' || (is_array($nodeType) && in_array('Recipe', $nodeType, true));

                if ($isRecipe && array_key_exists('recipeCategory', $arr)) {
                    return $this->normalizeCategory($arr['recipeCategory']);
                }
            }
        }

        if (array_key_exists('recipeCategory', $d)) {
            return $this->normalizeCategory($d['recipeCategory']);
        }

        return null;
    }

    private function getCuisine(mixed $data): ?string
    {
        $d = (array) $data;

        if (array_key_exists('@graph', $d) && is_array($d['@graph'])) {
            foreach ($d['@graph'] as $node) {
                $arr = (array) $node;
                $nodeType = $arr['@type'] ?? null;
                $isRecipe = $nodeType === 'Recipe' || (is_array($nodeType) && in_array('Recipe', $nodeType, true));

                if ($isRecipe && array_key_exists('recipeCuisine', $arr)) {
                    return $this->normalizeCategory($arr['recipeCuisine']);
                }
            }
        }

        if (array_key_exists('recipeCuisine', $d)) {
            return $this->normalizeCategory($d['recipeCuisine']);
        }

        return null;
    }

    private function normalizeCategory(mixed $value): ?string
    {
        if (is_string($value)) {
            return $value !== '' ? $value : null;
        }

        if (! is_array($value)) {
            return null;
        }

        $filtered = array_values(array_filter($value, fn ($item) => is_string($item) && $item !== ''));

        if ($filtered === []) {
            return null;
        }

        return implode(', ', $filtered);
    }

    private function decodeToArray(mixed $value): array
    {
        if (is_array($value)) {
            return $value;
        }

        if (! is_string($value) || $value === '') {
            return [];
        }

        $decoded = json_decode($value, true);

        return is_array($decoded) ? $decoded : [];
    }

    private function decodeNutrition(mixed $value): array
    {
        if (! is_string($value) || $value === '' || $value === '""') {
            return [];
        }

        $decoded = json_decode($value, true);

        if (! $decoded) {
            return [];
        }

        if (array_is_list($decoded)) {
            return $decoded;
        }

        return [$decoded];
    }

    private function standardDirectionsToArray(mixed $data): array
    {
        if (! is_array($data)) {
            return $data ? [$data] : [];
        }

        $formatted = [];

        foreach ($data as $step) {
            $arr = (array) $step;

            if (($arr['@type'] ?? null) === 'HowToSection') {
                foreach (($arr['itemListElement'] ?? []) as $sectionStep) {
                    if (isset($sectionStep->text)) {
                        $formatted[$arr['name'] ?? 'Steps'][] = $sectionStep->text;
                    }
                }

                continue;
            }

            if (array_key_exists('text', $arr)) {
                array_push($formatted, ...$this->splitInlineNumberedSteps($arr['text']));
            }
        }

        return $formatted;
    }

    /**
     * Some sites put every step in a single text block with inline numbers
     * ("1. Chop. 2. Fry. 3. Serve."). If the text starts at "1." and counts
     * up sequentially, split it into one step per number; otherwise return
     * the text untouched.
     *
     * @return list<string>
     */
    private function splitInlineNumberedSteps(mixed $text): array
    {
        if (! is_string($text)) {
            return [$text];
        }

        $text = trim($text);

        if (! preg_match('/^1\.\s*/u', $text, $first)) {
            return [$text];
        }

        $steps = [];
        $stepStart = strlen($first[0]);
        $next = 2;

        // The next marker must follow whitespace or sentence punctuation and
        // precede a capital letter, so "about 2. Add" counts but "2.5 cups" doesn't.
        while (preg_match(
            '/(?<=[\s.!?)\x{00A0}])'.$next.'\.\s*(?=\p{Lu})/u',
            $text,
            $match,
            PREG_OFFSET_CAPTURE,
            $stepStart
        )) {
            [$marker, $offset] = $match[0];
            $steps[] = trim(substr($text, $stepStart, $offset - $stepStart));
            $stepStart = $offset + strlen($marker);
            $next++;
        }

        if ($steps === []) {
            return [$text];
        }

        $steps[] = trim(substr($text, $stepStart));

        return array_values(array_map(
            fn (string $step) => mb_strtoupper(mb_substr($step, 0, 1)).mb_substr($step, 1),
            array_filter($steps, fn (string $step) => $step !== ''),
        ));
    }

    private function getWebsite(mixed $data, string $fallbackUrl): array
    {
        $d = (array) $data;
        $domain = null;
        $site = null;

        if (array_key_exists('@graph', $d) && is_array($d['@graph'])) {
            foreach ($d['@graph'] as $node) {
                $arr = (array) $node;
                $nodeType = $arr['@type'] ?? null;

                if ($nodeType === 'WebSite' || (is_array($nodeType) && in_array('WebSite', $nodeType, true))) {
                    $domain = $this->resolveDomain($arr['url'] ?? null, $fallbackUrl);
                    $site = $arr['name'] ?? null;
                    break;
                }
            }
        }

        if (! $site && array_key_exists('author', $d)) {
            $author = $d['author'];
            if (is_array($author) && isset($author[0])) {
                $first = $author[0];
                $site = is_object($first) ? ($first->name ?? null) : ($first['name'] ?? null);
            } elseif (is_object($author)) {
                $site = $author->name ?? null;
            } elseif (is_array($author)) {
                $site = $author['name'] ?? null;
            }
        }

        if (! $domain) {
            $domain = $this->resolveDomain($d['url'] ?? null, $fallbackUrl);
        }

        if (! $site) {
            $parsed = parse_url($fallbackUrl);
            $site = $parsed['host'] ?? 'Unknown';
        }

        return [$domain, $site];
    }

    /**
     * Resolves a scheme+host "domain" string from a candidate URL, falling
     * back to $fallbackUrl (the actual URL we successfully fetched, so
     * always well-formed) when the candidate is missing, malformed, or
     * protocol-relative (e.g. NYT Cooking's JSON-LD uses `//host/path` URLs
     * with no scheme, which parse_url() does not resolve a scheme for).
     * site_domain is a NOT NULL column, so this must never return null.
     */
    private function resolveDomain(mixed $candidate, string $fallbackUrl): ?string
    {
        foreach ([$candidate, $fallbackUrl] as $url) {
            if (! is_string($url) || $url === '') {
                continue;
            }

            $parsed = parse_url(str_starts_with($url, '//') ? 'https:'.$url : $url);

            if (isset($parsed['host'])) {
                return ($parsed['scheme'] ?? 'https').'://'.$parsed['host'];
            }
        }

        return null;
    }

    private function getWebPage(mixed $data): array
    {
        $description = null;
        $siteLink = null;
        $d = (array) $data;

        if (array_key_exists('@graph', $d) && is_array($d['@graph'])) {
            foreach ($d['@graph'] as $node) {
                $arr = (array) $node;
                $nodeType = $arr['@type'] ?? null;
                $isWebPage = $nodeType === 'WebPage' || (is_array($nodeType) && in_array('WebPage', $nodeType, true));

                if ($isWebPage && array_key_exists('description', $arr)) {
                    $description = $arr['description'];
                }

                if ($isWebPage && array_key_exists('url', $arr)) {
                    $siteLink = $arr['url'];
                } elseif (array_key_exists('@id', $arr)) {
                    $siteLink = $arr['@id'];
                }
            }
        } elseif (array_key_exists('description', $d)) {
            $description = $d['description'];
        }

        return [$description, $siteLink];
    }

    private function getThumbnail(mixed $data): ?string
    {
        $d = (array) $data;

        if (array_key_exists('@graph', $d) && is_array($d['@graph'])) {
            foreach ($d['@graph'] as $node) {
                $arr = (array) $node;
                $nodeType = $arr['@type'] ?? null;

                if ($nodeType === 'Article' && array_key_exists('thumbnailUrl', $arr)) {
                    return $arr['thumbnailUrl'];
                }

                if ($nodeType === 'WebPage' && array_key_exists('thumbnailUrl', $arr)) {
                    return $arr['thumbnailUrl'];
                }

                if ($nodeType === 'ImageObject' && array_key_exists('url', $arr)) {
                    return $arr['url'];
                }
            }
        }

        if (! array_key_exists('image', $d)) {
            return null;
        }

        $image = $d['image'];

        if (is_string($image)) {
            return $image;
        }

        if (is_object($image)) {
            return $image->url ?? $image->contentUrl ?? null;
        }

        if (! is_array($image)) {
            return null;
        }

        $firstImage = $image[0] ?? null;

        if (is_string($firstImage)) {
            return $firstImage;
        }

        if (is_object($firstImage)) {
            return $firstImage->url ?? $firstImage->contentUrl ?? null;
        }

        if (is_array($firstImage)) {
            return $firstImage['url'] ?? $firstImage['contentUrl'] ?? null;
        }

        return null;
    }
}
