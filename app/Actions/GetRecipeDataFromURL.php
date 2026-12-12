<?php

namespace App\Actions;

use App\Actions\RecipeHtml\ExtractsRecipeJsonLd;
use Spatie\QueueableAction\QueueableAction;
use Spekulatius\PHPScraper\PHPScraper as Scraper;

class GetRecipeDataFromURL
{
    use ExtractsRecipeJsonLd;
    use QueueableAction;

    private $url;

    public function __construct($url)
    {

        $this->url = $url;
    }

    public function execute()
    {
        $scraper = new Scraper;

        $scraper->go($this->url);

        return $this->extractFromScraper($scraper, $this->url);
    }
}
