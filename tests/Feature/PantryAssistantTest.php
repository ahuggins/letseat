<?php

use App\Models\MealPlan;
use App\Models\NewRecipe;
use App\Models\PantryShare;
use App\Models\PantryStaple;
use App\Models\User;

function createPantryRecipe(array $overrides = []): NewRecipe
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
        'ingredients' => ['chicken breast', 'rice'],
    ], $overrides));
}

test('suggest redirects back to the pantry page with the submitted filters', function () {
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->post('/meal-planning/pantry', [
            'pantry_input' => 'chicken, rice',
            'filter_category' => 'Dinner',
            'filter_cuisine' => 'Italian',
            'filter_match_mode' => 'loose',
        ]);

    $response->assertRedirect('/meal-planning/pantry?pantry_input=chicken%2C%20rice&category=Dinner&cuisine=Italian&match_mode=loose');
});

test('adding a recipe to the meal plan creates a new plan when none exists', function () {
    $user = User::factory()->create();
    $recipe = createPantryRecipe(['name' => 'Chicken Rice Bowl']);

    $this->assertDatabaseCount('meal_plans', 0);

    $response = $this
        ->actingAs($user)
        ->post('/meal-planning/pantry/add-to-meal-plan', [
            'recipe_id' => $recipe->id,
        ]);

    $response->assertRedirect('/meal-planning/pantry?pantry_input=&category=&cuisine=&match_mode=strict');

    $mealPlan = MealPlan::query()->where('user_id', $user->id)->first();

    expect($mealPlan)->not->toBeNull();
    $this->assertDatabaseHas('meal_plan_recipes', [
        'meal_plan_id' => $mealPlan->id,
        'recipe_id' => $recipe->id,
        'recipe_name' => 'Chicken Rice Bowl',
    ]);
});

test('adding a recipe to the meal plan does not duplicate an existing entry', function () {
    $user = User::factory()->create();
    $recipe = createPantryRecipe();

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
        'ingredients' => $recipe->ingredients,
    ]);

    $this
        ->actingAs($user)
        ->post('/meal-planning/pantry/add-to-meal-plan', [
            'recipe_id' => $recipe->id,
        ]);

    $this->assertDatabaseCount('meal_plan_recipes', 1);
});

test('storing a new pantry staple marks it in stock', function () {
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->post('/meal-planning/pantry/staples', [
            'staple_name' => 'Olive Oil',
        ]);

    $response->assertSessionHasNoErrors();

    $this->assertDatabaseHas('pantry_staples', [
        'user_id' => $user->id,
        'name' => 'Olive Oil',
        'is_in_stock' => true,
    ]);
});

test('storing a staple that already exists for the pantry group restocks it instead of duplicating', function () {
    $owner = User::factory()->create();
    $viewer = User::factory()->create();

    PantryShare::create([
        'owner_user_id' => $owner->id,
        'viewer_user_id' => $viewer->id,
        'status' => PantryShare::STATUS_ACCEPTED,
        'accepted_at' => now(),
    ]);

    PantryStaple::create([
        'user_id' => $owner->id,
        'name' => 'Rice',
        'is_in_stock' => false,
    ]);

    $response = $this
        ->actingAs($viewer)
        ->post('/meal-planning/pantry/staples', [
            'staple_name' => 'rice',
        ]);

    $response->assertSessionHasNoErrors();

    $this->assertDatabaseCount('pantry_staples', 1);
    $this->assertDatabaseHas('pantry_staples', [
        'user_id' => $owner->id,
        'name' => 'Rice',
        'is_in_stock' => true,
    ]);
});

test('owner can delete their own pantry staple', function () {
    $user = User::factory()->create();

    $staple = PantryStaple::create([
        'user_id' => $user->id,
        'name' => 'Flour',
        'is_in_stock' => true,
    ]);

    $response = $this
        ->actingAs($user)
        ->delete("/meal-planning/pantry/staples/{$staple->id}");

    $response->assertSessionHasNoErrors();

    $this->assertDatabaseMissing('pantry_staples', [
        'id' => $staple->id,
    ]);
});

test('a user without pantry access cannot delete another users staple', function () {
    $owner = User::factory()->create();
    $stranger = User::factory()->create();

    $staple = PantryStaple::create([
        'user_id' => $owner->id,
        'name' => 'Flour',
        'is_in_stock' => true,
    ]);

    $response = $this
        ->actingAs($stranger)
        ->delete("/meal-planning/pantry/staples/{$staple->id}");

    $response->assertForbidden();

    $this->assertDatabaseHas('pantry_staples', [
        'id' => $staple->id,
    ]);
});
