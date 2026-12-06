<?php

use App\Models\NewRecipe;
use App\Models\User;

function createBrowseRecipe(array $overrides = []): NewRecipe
{
    static $counter = 0;
    $counter++;

    return NewRecipe::create(array_merge([
        'name' => "Recipe {$counter}",
        'slug' => "recipe-{$counter}",
        'url' => "https://example.com/recipe-{$counter}",
        'site_domain' => 'example.com',
        'site_name' => 'Example',
        'user_id' => User::factory()->create()->id,
        'category' => 'Dinner',
    ], $overrides));
}

test('recipes index lists recipes with viewer favorite and made state', function () {
    $user = User::factory()->create();
    $favorited = createBrowseRecipe(['name' => 'Favorited Recipe']);
    createBrowseRecipe(['name' => 'Plain Recipe']);

    $user->favoriteRecipes()->attach($favorited->id);

    $response = $this
        ->actingAs($user)
        ->get('/recipes');

    $response
        ->assertOk()
        ->assertInertia(fn ($page) => $page->has('recipes.data', 2));
});

test('my favorites only lists recipes the viewer favorited', function () {
    $user = User::factory()->create();
    $favorited = createBrowseRecipe(['name' => 'Favorited Recipe']);
    createBrowseRecipe(['name' => 'Plain Recipe']);

    $user->favoriteRecipes()->attach($favorited->id);

    $response = $this
        ->actingAs($user)
        ->get('/my-favorites');

    $response
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->has('recipes.data', 1)
            ->where('recipes.data.0.name', 'Favorited Recipe')
        );
});

test('my favorites does not include another users favorites', function () {
    $user = User::factory()->create();
    $otherUser = User::factory()->create();
    $recipe = createBrowseRecipe();

    $otherUser->favoriteRecipes()->attach($recipe->id);

    $response = $this
        ->actingAs($user)
        ->get('/my-favorites');

    $response
        ->assertOk()
        ->assertInertia(fn ($page) => $page->has('recipes.data', 0));
});

test('my makes only lists recipes the viewer marked as made', function () {
    $user = User::factory()->create();
    $made = createBrowseRecipe(['name' => 'Made Recipe']);
    createBrowseRecipe(['name' => 'Unmade Recipe']);

    $user->madeRecipes()->attach($made->id);

    $response = $this
        ->actingAs($user)
        ->get('/my-makes');

    $response
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->has('recipes.data', 1)
            ->where('recipes.data.0.name', 'Made Recipe')
        );
});

test('recipes index filters by category', function () {
    $user = User::factory()->create();
    createBrowseRecipe(['name' => 'Dinner Recipe', 'category' => 'Dinner']);
    createBrowseRecipe(['name' => 'Breakfast Recipe', 'category' => 'Breakfast']);

    $response = $this
        ->actingAs($user)
        ->get('/recipes?category=Breakfast');

    $response
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->has('recipes.data', 1)
            ->where('recipes.data.0.name', 'Breakfast Recipe')
        );
});

test('recipe search returns matching recipes', function () {
    $user = User::factory()->create();
    createBrowseRecipe(['name' => 'Chicken Alfredo']);
    createBrowseRecipe(['name' => 'Beef Tacos']);

    $response = $this
        ->actingAs($user)
        ->get('/search?q=Chicken');

    $response
        ->assertOk()
        ->assertInertia(fn ($page) => $page->has('recipes.data.data', 1));
});
