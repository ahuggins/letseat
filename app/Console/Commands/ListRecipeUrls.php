<?php

namespace App\Console\Commands;

use App\Models\NewRecipe;
use Illuminate\Console\Command;

class ListRecipeUrls extends Command
{
    protected $signature = 'recipes:list-urls
                            {--unique : Only list each distinct URL once}
                            {--sort : Sort the URLs alphabetically}';

    protected $description = 'List the source URL of every recipe in new_recipes';

    public function handle(): int
    {
        $urls = NewRecipe::query()
            ->orderBy('id')
            ->pluck('url')
            ->filter();

        if ($this->option('unique')) {
            $urls = $urls->unique();
        }

        if ($this->option('sort')) {
            $urls = $urls->sort();
        }

        $urls->values()->each(fn (string $url) => $this->line($url));

        $this->newLine();
        $this->info("Total: {$urls->count()}");

        return self::SUCCESS;
    }
}
