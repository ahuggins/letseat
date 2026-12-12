<?php

namespace App\Actions\RecipeHtml;

use Spekulatius\PHPScraper\PHPScraper as Scraper;
use Symfony\Component\DomCrawler\Crawler;

/**
 * Shared XPath helpers for the per-plugin recipe HTML parsers.
 */
trait MatchesHtmlClasses
{
    /**
     * Builds a class-token XPath match, either against the whole document
     * (via the Scraper/Crawler's own filter()) or relative to a node.
     */
    private static function classMatch(Scraper|Crawler $context, string $tag, string $class, bool $relative = false): Crawler
    {
        $prefix = $relative ? './/' : '//';
        $xpath = "{$prefix}{$tag}[contains(concat(' ', normalize-space(@class), ' '), ' {$class} ')]";

        return $context instanceof Crawler ? $context->filterXPath($xpath) : $context->filter($xpath);
    }

    private function cleanText(string $text): ?string
    {
        $trimmed = trim($text);

        return $trimmed !== '' ? $trimmed : null;
    }
}
