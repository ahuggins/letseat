<?php

use App\Models\MealPlan;
use App\Models\NewRecipe;
use App\Models\User;

function createInteractionRecipe(array $overrides = []): NewRecipe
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
    ], $overrides));
}

test('user can favorite a recipe', function () {
    $user = User::factory()->create();
    $recipe = createInteractionRecipe();

    $response = $this
        ->actingAs($user)
        ->post("/recipes/{$recipe->id}/favorite");

    $response->assertSessionHasNoErrors();

    $this->assertDatabaseHas('new_recipe_favorites', [
        'user_id' => $user->id,
        'new_recipe_id' => $recipe->id,
    ]);
});

test('favoriting the same recipe twice does not duplicate the record', function () {
    $user = User::factory()->create();
    $recipe = createInteractionRecipe();

    $user->favoriteRecipes()->attach($recipe->id);

    $this
        ->actingAs($user)
        ->post("/recipes/{$recipe->id}/favorite");

    $this->assertDatabaseCount('new_recipe_favorites', 1);
});

test('user can unfavorite a recipe', function () {
    $user = User::factory()->create();
    $recipe = createInteractionRecipe();

    $user->favoriteRecipes()->attach($recipe->id);

    $response = $this
        ->actingAs($user)
        ->delete("/recipes/{$recipe->id}/favorite");

    $response->assertSessionHasNoErrors();

    $this->assertDatabaseMissing('new_recipe_favorites', [
        'user_id' => $user->id,
        'new_recipe_id' => $recipe->id,
    ]);
});

test('user can mark a recipe as made', function () {
    $user = User::factory()->create();
    $recipe = createInteractionRecipe();

    $response = $this
        ->actingAs($user)
        ->post("/recipes/{$recipe->id}/made");

    $response->assertSessionHasNoErrors();

    $this->assertDatabaseHas('new_recipe_mades', [
        'user_id' => $user->id,
        'new_recipe_id' => $recipe->id,
    ]);
});

test('user can unmark a recipe as made', function () {
    $user = User::factory()->create();
    $recipe = createInteractionRecipe();

    $user->madeRecipes()->attach($recipe->id);

    $response = $this
        ->actingAs($user)
        ->delete("/recipes/{$recipe->id}/made");

    $response->assertSessionHasNoErrors();

    $this->assertDatabaseMissing('new_recipe_mades', [
        'user_id' => $user->id,
        'new_recipe_id' => $recipe->id,
    ]);
});

test('favoriting one recipe does not affect another users favorites', function () {
    $userOne = User::factory()->create();
    $userTwo = User::factory()->create();
    $recipe = createInteractionRecipe();

    $userTwo->favoriteRecipes()->attach($recipe->id);

    $this
        ->actingAs($userOne)
        ->post("/recipes/{$recipe->id}/favorite");

    $this->assertDatabaseHas('new_recipe_favorites', [
        'user_id' => $userOne->id,
        'new_recipe_id' => $recipe->id,
    ]);
    $this->assertDatabaseHas('new_recipe_favorites', [
        'user_id' => $userTwo->id,
        'new_recipe_id' => $recipe->id,
    ]);
});

test('adding a recipe to the current meal plan creates one when none exists', function () {
    $user = User::factory()->create();
    $recipe = createInteractionRecipe(['name' => 'Taco Night']);

    $this->assertDatabaseCount('meal_plans', 0);

    $response = $this
        ->actingAs($user)
        ->post("/recipes/{$recipe->id}/meal-plan");

    $response->assertSessionHasNoErrors();

    $mealPlan = MealPlan::query()->where('user_id', $user->id)->first();

    expect($mealPlan)->not->toBeNull();
    $this->assertDatabaseHas('meal_plan_recipes', [
        'meal_plan_id' => $mealPlan->id,
        'recipe_id' => $recipe->id,
    ]);
});

test('adding a recipe already in the current meal plan does not duplicate it', function () {
    $user = User::factory()->create();
    $recipe = createInteractionRecipe();

    $mealPlan = MealPlan::create([
        'user_id' => $user->id,
        'name' => 'Week 1',
        'week_start' => now(),
        'week_end' => now()->addDays(7),
    ]);

    $mealPlan->recipes()->create([
        'recipe_id' => $recipe->id,
        'recipe_name' => $recipe->name,
        'recipe_category' => $recipe->category,
        'cook_time' => '30 min',
        'ingredients' => [],
    ]);

    $this
        ->actingAs($user)
        ->post("/recipes/{$recipe->id}/meal-plan");

    $this->assertDatabaseCount('meal_plan_recipes', 1);
});
