<?php

namespace App\Exceptions\Recipe;

/**
 * The site actively prevented the scrape (a Cloudflare/JS challenge, an
 * explicit "access denied" response, etc.) rather than simply lacking
 * recipe markup. Distinct from RecipeSchemaNotFoundException so logs and
 * callers can tell "blocked" apart from "nothing to find".
 */
class RecipeScrapeBlockedException extends \RuntimeException {}
