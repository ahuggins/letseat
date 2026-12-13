<?php

use App\Models\NewRecipe;
use App\Models\User;

function makeCategoryMapRecipe(string $url): NewRecipe
{
    static $counter = 0;
    $counter++;

    return NewRecipe::create([
        'name' => "Category Map Recipe {$counter}",
        'slug' => "category-map-recipe-{$counter}",
        'url' => $url,
        'site_domain' => 'example.com',
        'site_name' => 'Example',
        'user_id' => User::factory()->create()->id,
    ]);
}

test('it applies categories from a json url map', function () {
    $recipe = makeCategoryMapRecipe('https://example.com/soup-recipe');

    $file = tempnam(sys_get_temp_dir(), 'category-map').'.json';
    file_put_contents($file, json_encode([
        'https://example.com/soup-recipe' => 'Soup',
    ]));

    $this->artisan('recipes:apply-category-map '.escapeshellarg($file))
        ->expectsOutputToContain('Recipes updated: 1')
        ->assertExitCode(0);

    expect($recipe->fresh()->categories)->toBe(['Soup']);

    unlink($file);
});

test('it reports urls with no matching recipe and does not fail', function () {
    $file = tempnam(sys_get_temp_dir(), 'category-map').'.json';
    file_put_contents($file, json_encode([
        'https://example.com/does-not-exist' => 'Soup',
    ]));

    $this->artisan('recipes:apply-category-map '.escapeshellarg($file))
        ->expectsOutputToContain('Recipes updated: 0')
        ->expectsOutputToContain('URLs with no matching recipe (skipped): 1')
        ->assertExitCode(0);

    unlink($file);
});

test('dry run previews without writing changes', function () {
    $recipe = makeCategoryMapRecipe('https://example.com/dry-run-recipe');

    $file = tempnam(sys_get_temp_dir(), 'category-map').'.json';
    file_put_contents($file, json_encode([
        'https://example.com/dry-run-recipe' => 'Dessert',
    ]));

    $this->artisan('recipes:apply-category-map '.escapeshellarg($file).' --dry-run')
        ->expectsOutputToContain('Recipes would be updated: 1')
        ->assertExitCode(0);

    expect($recipe->fresh()->categories)->toBe([]);

    unlink($file);
});
