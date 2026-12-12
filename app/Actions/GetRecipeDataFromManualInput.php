<?php

namespace App\Actions;

use App\Actions\RecipeHtml\ExtractsRecipeJsonLd;
use App\Exceptions\Recipe\RecipeSchemaNotFoundException;
use Spatie\QueueableAction\QueueableAction;
use Spekulatius\PHPScraper\PHPScraper as Scraper;

/**
 * Accepts either a full HTML page (pasted from the browser's "View Source"
 * / dev tools, e.g. to work around a site that blocks our scraper) or a
 * bare JSON-LD blob, alongside the page's URL. HTML input is loaded into a
 * real DOM so the same WPRM/Tasty HTML enrichment runs as a normal scrape;
 * bare JSON-LD input has no DOM, so html_extract is always null for it.
 */
class GetRecipeDataFromManualInput
{
    use ExtractsRecipeJsonLd;
    use QueueableAction;

    private $url;

    private $rawInput;

    public function __construct(string $url, string $rawInput)
    {
        $this->url = $url;
        $this->rawInput = $rawInput;
    }

    public function execute(): array
    {
        $trimmed = trim($this->rawInput);

        if ($trimmed === '') {
            throw new RecipeSchemaNotFoundException('Paste the page\'s HTML or its JSON-LD recipe data to import it.');
        }

        if ($trimmed !== '' && $trimmed[0] === '<') {
            $scraper = new Scraper;
            $scraper->setContent($this->url, $trimmed);

            return $this->extractFromScraper($scraper, $this->url);
        }

        $data = json_decode($trimmed, true);

        if (! is_array($data)) {
            throw new RecipeSchemaNotFoundException('That did not look like valid JSON-LD or HTML. Paste the page\'s HTML or its JSON-LD recipe data.');
        }

        return $this->buildResult($data, $this->url);
    }
}
