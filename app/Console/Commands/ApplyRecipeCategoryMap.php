<?php

namespace App\Console\Commands;

use App\Models\NewRecipe;
use Illuminate\Console\Command;

class ApplyRecipeCategoryMap extends Command
{
    protected $signature = 'recipes:apply-category-map
                            {file=database/data/recipe_category_map.json : Path to a JSON file mapping recipe url => category}
                            {--dry-run : Preview which recipes would change without writing anything}';

    protected $description = 'Set each recipe\'s category based on a JSON { "url": "Category" } map, matching recipes by their source url';

    public function handle(): int
    {
        $file = $this->argument('file');
        $path = str_starts_with($file, '/') ? $file : base_path($file);

        if (! file_exists($path)) {
            $this->error("File not found: {$path}");

            return self::FAILURE;
        }

        $map = json_decode((string) file_get_contents($path), true);

        if (! is_array($map)) {
            $this->error('The file does not contain a valid JSON object of url => category.');

            return self::FAILURE;
        }

        $dryRun = (bool) $this->option('dry-run');
        $updated = 0;
        $unmatchedUrls = [];

        foreach ($map as $url => $category) {
            $recipe = NewRecipe::query()->where('url', $url)->first();

            if (! $recipe) {
                $unmatchedUrls[] = $url;

                continue;
            }

            if ($dryRun) {
                $this->line("Would set #{$recipe->id} {$recipe->name} -> {$category}");
                $updated++;

                continue;
            }

            $recipe->categories = [$category];
            $recipe->saveQuietly();
            $updated++;
        }

        $verb = $dryRun ? 'would be updated' : 'updated';
        $this->info("Recipes {$verb}: {$updated}");

        if ($unmatchedUrls !== []) {
            $this->warn('URLs with no matching recipe (skipped): '.count($unmatchedUrls));

            foreach ($unmatchedUrls as $url) {
                $this->line("  - {$url}");
            }
        }

        return self::SUCCESS;
    }
}
