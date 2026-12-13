<?php

namespace App\Console\Commands;

use App\Models\NewRecipe;
use Illuminate\Console\Command;
use Illuminate\Support\Str;

class MergeRecipeCategories extends Command
{
    protected $signature = 'recipes:merge-categories
                            {into : The category name recipes should end up with}
                            {from* : One or more existing category names to merge into it and remove}
                            {--dry-run : Preview which recipes would change without writing anything}';

    protected $description = 'Replace a set of category names with a single canonical one across all recipes, removing the old names';

    public function handle(): int
    {
        $into = Str::title(trim((string) $this->argument('into')));
        $from = collect($this->argument('from'))
            ->map(fn ($value) => Str::title(trim((string) $value)))
            ->filter()
            ->unique()
            ->values();

        if ($into === '') {
            $this->error('The target category name cannot be empty.');

            return self::FAILURE;
        }

        if ($from->isEmpty()) {
            $this->error('Provide at least one category name to merge from.');

            return self::FAILURE;
        }

        $dryRun = (bool) $this->option('dry-run');
        $recipesTouched = 0;

        NewRecipe::query()
            ->with([])
            ->select(['id', 'name', 'category', 'categories'])
            ->chunkById(200, function ($recipes) use ($from, $into, $dryRun, &$recipesTouched) {
                foreach ($recipes as $recipe) {
                    $current = $recipe->categoryList();
                    $matches = array_intersect($current, $from->all());

                    if ($matches === []) {
                        continue;
                    }

                    $next = collect($current)
                        ->reject(fn ($category) => in_array($category, $from->all(), true))
                        ->push($into)
                        ->unique()
                        ->values()
                        ->all();

                    $recipesTouched++;

                    if ($dryRun) {
                        $this->line("Would update #{$recipe->id} {$recipe->name}: [".implode(', ', $current)."] -> [".implode(', ', $next).']');

                        continue;
                    }

                    $recipe->categories = $next;
                    $recipe->saveQuietly();
                }
            });

        $verb = $dryRun ? 'would be updated' : 'updated';
        $this->info("Merged [{$from->implode(', ')}] into \"{$into}\". Recipes {$verb}: {$recipesTouched}");

        return self::SUCCESS;
    }
}
