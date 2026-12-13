<?php

use App\Models\NewRecipe;
use App\Models\User;

function makeCategoryTestRecipe(array $overrides = []): NewRecipe
{
    static $counter = 0;
    $counter++;

    return NewRecipe::create(array_merge([
        'name' => "Category Recipe {$counter}",
        'slug' => "category-recipe-{$counter}",
        'url' => "https://example.com/category-recipe-{$counter}",
        'site_domain' => 'example.com',
        'site_name' => 'Example',
        'user_id' => User::factory()->create()->id,
    ], $overrides));
}

test('a comma separated category string is split into a normalized categories array', function () {
    $recipe = makeCategoryTestRecipe([
        'category' => 'dinner, quick meals',
    ]);

    expect($recipe->categories)->toBe(['Dinner', 'Quick Meals']);
    expect($recipe->category)->toBe('Dinner, Quick Meals');
});

test('a slash separated category string is split into a normalized categories array', function () {
    $recipe = makeCategoryTestRecipe([
        'category' => 'Dinner/Lunch',
    ]);

    expect($recipe->categories)->toBe(['Dinner', 'Lunch']);
});

test('html entities in categories are decoded', function () {
    $recipe = makeCategoryTestRecipe([
        'category' => 'Appetizers &amp; Snacks',
    ]);

    expect($recipe->categories)->toBe(['Appetizers & Snacks']);
});

test('setting categories directly normalizes and dedupes each entry', function () {
    $recipe = makeCategoryTestRecipe([
        'categories' => ['dinner', 'DINNER', 'quick'],
    ]);

    expect($recipe->categories)->toBe(['Dinner', 'Quick']);
    expect($recipe->category)->toBe('Dinner, Quick');
});

test('cuisine is normalized the same way as category', function () {
    $recipe = makeCategoryTestRecipe([
        'cuisine' => 'tex-mex, southwestern',
    ]);

    expect($recipe->cuisine)->toBe('Tex-Mex, Southwestern');
});

test('categoryList falls back to the legacy category string when categories is empty', function () {
    $recipe = makeCategoryTestRecipe([
        'category' => 'Breakfast, Brunch',
    ]);

    expect($recipe->categoryList())->toBe(['Breakfast', 'Brunch']);
});
