<?php

use App\Actions\GetNewRecipe;
use App\Models\User;

test('importing a recipe from manual fields populates a normalized categories array', function () {
    $user = User::factory()->create();

    $recipe = (new GetNewRecipe)->executeFromManualFields([
        'name' => 'Weeknight Pasta',
        'source' => 'Cookbook',
        'category' => 'dinner, quick meals',
        'cuisine' => 'italian',
        'ingredients' => "Pasta\nSauce",
        'directions' => 'Boil pasta',
    ], $user->id);

    expect($recipe->categories)->toBe(['Dinner', 'Quick Meals']);
    expect($recipe->category)->toBe('Dinner, Quick Meals');
    expect($recipe->cuisine)->toBe('Italian');
});
