<?php

use App\Models\MealPlan;
use App\Models\MealPlanShare;
use App\Models\NewRecipe;
use App\Models\PantryShare;
use App\Models\PantryStaple;
use App\Models\User;

function createShowRecipe(array $overrides = []): NewRecipe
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

test('recipe page flags whether the recipe is in the current meal plan', function () {
    $user = User::factory()->create();
    $recipe = createShowRecipe(['name' => 'Taco Night']);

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
        'cook_time' => '20 min',
        'ingredients' => [],
    ]);

    $response = $this
        ->actingAs($user)
        ->get("/recipe/{$recipe->slug}");

    $response
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('recipe.is_in_current_meal_plan', true));
});

test('recipe page does not flag a recipe absent from the current meal plan', function () {
    $user = User::factory()->create();
    $recipe = createShowRecipe();

    $response = $this
        ->actingAs($user)
        ->get("/recipe/{$recipe->slug}");

    $response
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('recipe.is_in_current_meal_plan', false));
});

test('a shared meal plan member sees the owners current meal plan reflected', function () {
    $owner = User::factory()->create();
    $viewer = User::factory()->create();
    $recipe = createShowRecipe();

    MealPlanShare::create([
        'owner_user_id' => $owner->id,
        'viewer_user_id' => $viewer->id,
        'status' => MealPlanShare::STATUS_ACCEPTED,
        'accepted_at' => now(),
    ]);

    $mealPlan = MealPlan::create([
        'user_id' => $owner->id,
        'name' => 'Week 1',
        'week_start' => now(),
        'week_end' => now()->addDays(7),
    ]);

    $mealPlan->recipes()->create([
        'recipe_id' => $recipe->id,
        'recipe_name' => $recipe->name,
        'recipe_category' => $recipe->category,
        'cook_time' => '20 min',
        'ingredients' => [],
    ]);

    $response = $this
        ->actingAs($viewer)
        ->get("/recipe/{$recipe->slug}");

    $response
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('recipe.is_in_current_meal_plan', true));
});

test('recipe page shows whether the viewer has made the recipe', function () {
    $user = User::factory()->create();
    $recipe = createShowRecipe();

    $user->madeRecipes()->attach($recipe->id);

    $response = $this
        ->actingAs($user)
        ->get("/recipe/{$recipe->slug}");

    $response
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('recipe.is_made', true));
});

test('recipe page lists in-stock pantry items shared with the viewer', function () {
    $owner = User::factory()->create();
    $viewer = User::factory()->create();
    $recipe = createShowRecipe();

    PantryShare::create([
        'owner_user_id' => $owner->id,
        'viewer_user_id' => $viewer->id,
        'status' => PantryShare::STATUS_ACCEPTED,
        'accepted_at' => now(),
    ]);

    PantryStaple::create([
        'user_id' => $owner->id,
        'name' => 'Olive Oil',
        'is_in_stock' => true,
    ]);

    PantryStaple::create([
        'user_id' => $owner->id,
        'name' => 'Expired Milk',
        'is_in_stock' => false,
    ]);

    $response = $this
        ->actingAs($viewer)
        ->get("/recipe/{$recipe->slug}");

    $response
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->has('pantryInStockItems', 1)
            ->where('pantryInStockItems.0', 'Olive Oil')
        );
});
