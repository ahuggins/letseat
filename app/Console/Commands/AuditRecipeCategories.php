<?php

namespace App\Console\Commands;

use App\Models\NewRecipe;
use Illuminate\Console\Command;

class AuditRecipeCategories extends Command
{
    private const ALLOWED_CATEGORIES = [
        'Bread',
        'Breakfast',
        'Dessert',
        'Rice',
        'Pasta',
        'Condiments',
        'Protein',
        'Bowls',
        'Sandwich',
        'Salad',
        'Soup',
        'Vegetable Side',
    ];

    protected $signature = 'recipes:audit-categories';

    protected $description = 'List recipes whose category is not one of the 12 allowed categories';

    public function handle(): int
    {
        $offenders = NewRecipe::query()
            ->with([])
            ->select(['id', 'name', 'url', 'category', 'categories'])
            ->get()
            ->filter(fn (NewRecipe $recipe) => array_diff($recipe->categoryList(), self::ALLOWED_CATEGORIES) !== []);

        if ($offenders->isEmpty()) {
            $this->info('Every recipe already uses only the 12 allowed categories.');

            return self::SUCCESS;
        }

        foreach ($offenders as $recipe) {
            $this->line("#{$recipe->id} {$recipe->name} -> ".implode(', ', $recipe->categoryList())." | {$recipe->url}");
        }

        $this->newLine();
        $this->warn("Recipes outside the allowed categories: {$offenders->count()}");

        return self::SUCCESS;
    }
}
