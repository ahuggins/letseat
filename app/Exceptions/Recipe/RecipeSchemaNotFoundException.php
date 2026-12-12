<?php

namespace App\Exceptions\Recipe;

/**
 * The page loaded fine (no block signals detected) but simply doesn't
 * contain a Recipe JSON-LD node. Distinct from RecipeScrapeBlockedException
 * so logs and callers can tell "nothing to find" apart from "blocked".
 */
class RecipeSchemaNotFoundException extends \RuntimeException {}
