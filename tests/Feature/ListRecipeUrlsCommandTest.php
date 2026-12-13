<?php

use App\Models\NewRecipe;
use App\Models\User;

function makeUrlListingRecipe(string $url): NewRecipe
{
    static $counter = 0;
    $counter++;

    return NewRecipe::create([
        'name' => "URL Recipe {$counter}",
        'slug' => "url-recipe-{$counter}",
        'url' => $url,
        'site_domain' => 'example.com',
        'site_name' => 'Example',
        'user_id' => User::factory()->create()->id,
    ]);
}

test('it lists every recipe url', function () {
    makeUrlListingRecipe('https://example.com/a');
    makeUrlListingRecipe('https://example.com/b');

    $this->artisan('recipes:list-urls')
        ->expectsOutputToContain('https://example.com/a')
        ->expectsOutputToContain('https://example.com/b')
        ->assertExitCode(0);
});

test('it dedupes urls with --unique', function () {
    makeUrlListingRecipe('https://example.com/dupe');
    makeUrlListingRecipe('https://example.com/dupe');

    $this->artisan('recipes:list-urls --unique')
        ->expectsOutputToContain('Total: 1')
        ->assertExitCode(0);
});
