<?php

use App\Models\NewRecipe;
use App\Models\User;

test('it reports recipes using a category outside the allowed list', function () {
    NewRecipe::create([
        'name' => 'Allowed Category Recipe',
        'slug' => 'allowed-category-recipe',
        'url' => 'https://example.com/allowed',
        'site_domain' => 'example.com',
        'site_name' => 'Example',
        'user_id' => User::factory()->create()->id,
        'categories' => ['Soup'],
    ]);

    NewRecipe::create([
        'name' => 'Disallowed Category Recipe',
        'slug' => 'disallowed-category-recipe',
        'url' => 'https://example.com/disallowed',
        'site_domain' => 'example.com',
        'site_name' => 'Example',
        'user_id' => User::factory()->create()->id,
        'categories' => ['Appetizer'],
    ]);

    $this->artisan('recipes:audit-categories')
        ->expectsOutputToContain('Disallowed Category Recipe')
        ->expectsOutputToContain('Recipes outside the allowed categories: 1')
        ->doesntExpectOutputToContain('Allowed Category Recipe')
        ->assertExitCode(0);
});

test('it reports success when every recipe is within the allowed list', function () {
    NewRecipe::create([
        'name' => 'Allowed Category Recipe',
        'slug' => 'only-allowed-category-recipe',
        'url' => 'https://example.com/only-allowed',
        'site_domain' => 'example.com',
        'site_name' => 'Example',
        'user_id' => User::factory()->create()->id,
        'categories' => ['Bread'],
    ]);

    $this->artisan('recipes:audit-categories')
        ->expectsOutputToContain('Every recipe already uses only the 12 allowed categories.')
        ->assertExitCode(0);
});
