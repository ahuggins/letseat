<?php

use App\Models\MealPlan;
use App\Models\MealPlanShare;
use App\Models\NewRecipe;
use App\Models\PantryStaple;
use App\Models\User;

function createPlanningRecipe(array $overrides = []): NewRecipe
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
        'ingredients' => ['chicken breast', 'rice'],
    ], $overrides));
}

test('assembling a meal plan creates it with the selected recipes', function () {
    $user = User::factory()->create();
    $recipeOne = createPlanningRecipe(['name' => 'Chicken Rice']);
    $recipeTwo = createPlanningRecipe(['name' => 'Beef Stew']);

    $response = $this
        ->actingAs($user)
        ->post('/meal-planning/assemble', [
            'selected_ids' => [$recipeOne->id, $recipeTwo->id],
        ]);

    $mealPlan = MealPlan::query()->where('user_id', $user->id)->first();

    $response->assertRedirect("/meal-planning/list/{$mealPlan->id}");

    expect($mealPlan)->not->toBeNull();
    $this->assertDatabaseHas('meal_plan_recipes', [
        'meal_plan_id' => $mealPlan->id,
        'recipe_id' => $recipeOne->id,
    ]);
    $this->assertDatabaseHas('meal_plan_recipes', [
        'meal_plan_id' => $mealPlan->id,
        'recipe_id' => $recipeTwo->id,
    ]);
});

test('assembling with no valid recipe ids does not create a meal plan', function () {
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->post('/meal-planning/assemble', [
            'selected_ids' => [999999],
        ]);

    $response->assertRedirect('/meal-planning');

    $this->assertDatabaseCount('meal_plans', 0);
});

test('owner can update the recipes in their meal plan', function () {
    $user = User::factory()->create();
    $originalRecipe = createPlanningRecipe(['name' => 'Original']);
    $newRecipe = createPlanningRecipe(['name' => 'Replacement']);

    $mealPlan = MealPlan::create([
        'user_id' => $user->id,
        'name' => 'Week 1',
        'week_start' => now(),
        'week_end' => now()->addDays(7),
        'checked_item_ids' => [1, 2],
        'pantry_item_ids' => [3],
    ]);

    $mealPlan->recipes()->create([
        'recipe_id' => $originalRecipe->id,
        'recipe_name' => $originalRecipe->name,
        'recipe_category' => $originalRecipe->category,
        'cook_time' => '30 min',
        'ingredients' => $originalRecipe->ingredients,
    ]);

    $response = $this
        ->actingAs($user)
        ->patch("/meal-planning/{$mealPlan->id}/recipes", [
            'selected_ids' => [$newRecipe->id],
        ]);

    $response->assertRedirect("/meal-planning/list/{$mealPlan->id}");

    $this->assertDatabaseMissing('meal_plan_recipes', [
        'meal_plan_id' => $mealPlan->id,
        'recipe_id' => $originalRecipe->id,
    ]);
    $this->assertDatabaseHas('meal_plan_recipes', [
        'meal_plan_id' => $mealPlan->id,
        'recipe_id' => $newRecipe->id,
    ]);

    $mealPlan->refresh();
    expect($mealPlan->checked_item_ids)->toBe([])
        ->and($mealPlan->pantry_item_ids)->toBe([]);
});

test('a user without access cannot update another users meal plan', function () {
    $owner = User::factory()->create();
    $stranger = User::factory()->create();
    $recipe = createPlanningRecipe();

    $mealPlan = MealPlan::create([
        'user_id' => $owner->id,
        'name' => 'Week 1',
        'week_start' => now(),
        'week_end' => now()->addDays(7),
    ]);

    $response = $this
        ->actingAs($stranger)
        ->patch("/meal-planning/{$mealPlan->id}/recipes", [
            'selected_ids' => [$recipe->id],
        ]);

    $response->assertForbidden();
});

test('a shared viewer can update the owners meal plan once the share is accepted', function () {
    $owner = User::factory()->create();
    $viewer = User::factory()->create();
    $recipe = createPlanningRecipe();

    $mealPlan = MealPlan::create([
        'user_id' => $owner->id,
        'name' => 'Week 1',
        'week_start' => now(),
        'week_end' => now()->addDays(7),
    ]);

    MealPlanShare::create([
        'owner_user_id' => $owner->id,
        'viewer_user_id' => $viewer->id,
        'status' => MealPlanShare::STATUS_ACCEPTED,
        'accepted_at' => now(),
    ]);

    $response = $this
        ->actingAs($viewer)
        ->patch("/meal-planning/{$mealPlan->id}/recipes", [
            'selected_ids' => [$recipe->id],
        ]);

    $response->assertRedirect("/meal-planning/list/{$mealPlan->id}");

    $this->assertDatabaseHas('meal_plan_recipes', [
        'meal_plan_id' => $mealPlan->id,
        'recipe_id' => $recipe->id,
    ]);
});

test('viewing a meal plan list shows its recipes and checklist items', function () {
    $user = User::factory()->create();
    $recipe = createPlanningRecipe([
        'name' => 'Taco Night',
        'ingredients' => ['ground beef', 'taco shells'],
    ]);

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
        'ingredients' => $recipe->ingredients,
    ]);

    $response = $this
        ->actingAs($user)
        ->get("/meal-planning/list/{$mealPlan->id}");

    $response
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('mealPlan.id', $mealPlan->id)
            ->has('planRecipes', 1)
            ->has('checklistItems', 2)
            ->where('planRecipes.0.name', 'Taco Night')
        );
});

test('the standalone shopping checklist page lists needed items for the meal plan', function () {
    $user = User::factory()->create();
    $recipe = createPlanningRecipe([
        'name' => 'Taco Night',
        'ingredients' => ['ground beef', 'taco shells'],
    ]);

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
        'ingredients' => $recipe->ingredients,
    ]);

    $response = $this
        ->actingAs($user)
        ->get("/meal-planning/list/{$mealPlan->id}/checklist");

    $response
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('MealPlanningChecklist')
            ->where('mealPlan.id', $mealPlan->id)
            ->has('checklistItems', 2)
        );
});

test('a user without access cannot view another users shopping checklist', function () {
    $owner = User::factory()->create();
    $stranger = User::factory()->create();

    $mealPlan = MealPlan::create([
        'user_id' => $owner->id,
        'name' => 'Week 1',
        'week_start' => now(),
        'week_end' => now()->addDays(7),
    ]);

    $response = $this
        ->actingAs($stranger)
        ->get("/meal-planning/list/{$mealPlan->id}/checklist");

    $response->assertForbidden();
});

test('checklist items flag ingredients that match an in-stock pantry staple', function () {
    $user = User::factory()->create();
    $recipe = createPlanningRecipe([
        'name' => 'Garlic Noodles',
        'ingredients' => ['4 garlic cloves', '1 cup soy sauce'],
    ]);

    $garlicStaple = PantryStaple::create(['user_id' => $user->id, 'name' => 'garlic', 'is_in_stock' => true]);
    PantryStaple::create(['user_id' => $user->id, 'name' => 'flour', 'is_in_stock' => false]);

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
        'ingredients' => $recipe->ingredients,
    ]);

    $response = $this
        ->actingAs($user)
        ->get("/meal-planning/list/{$mealPlan->id}");

    $response
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('checklistItems.0.ingredient', '4 garlic cloves')
            ->where('checklistItems.0.in_pantry_staple', true)
            ->where('checklistItems.0.pantry_staple_ids', [$garlicStaple->id])
            ->where('checklistItems.1.ingredient', '1 cup soy sauce')
            ->where('checklistItems.1.in_pantry_staple', false)
            ->where('checklistItems.1.pantry_staple_ids', [])
        );
});

test('marking matched pantry staples out of stock removes them from the pantry match', function () {
    $user = User::factory()->create();
    $recipe = createPlanningRecipe([
        'name' => 'Garlic Noodles',
        'ingredients' => ['4 garlic cloves'],
    ]);

    $garlicStaple = PantryStaple::create(['user_id' => $user->id, 'name' => 'garlic', 'is_in_stock' => true]);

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
        'ingredients' => $recipe->ingredients,
    ]);

    $this
        ->actingAs($user)
        ->patch('/meal-planning/pantry/staples/mark-out', [
            'staple_ids' => [$garlicStaple->id],
        ])
        ->assertRedirect();

    expect($garlicStaple->refresh()->is_in_stock)->toBeFalse();

    $this
        ->actingAs($user)
        ->get("/meal-planning/list/{$mealPlan->id}")
        ->assertInertia(fn ($page) => $page
            ->where('checklistItems.0.in_pantry_staple', false)
        );
});

test('updating checklist state persists checked items and view mode', function () {
    $user = User::factory()->create();

    $mealPlan = MealPlan::create([
        'user_id' => $user->id,
        'name' => 'Week 1',
        'week_start' => now(),
        'week_end' => now()->addDays(7),
        'checked_item_ids' => [],
        'pantry_item_ids' => [],
        'checklist_view_mode' => 'combined',
    ]);

    $response = $this
        ->actingAs($user)
        ->patch("/meal-planning/list/{$mealPlan->id}/state", [
            'checked_item_ids' => [1, 2],
            'pantry_item_ids' => [3],
            'checklist_view_mode' => 'by-meal',
        ]);

    $response->assertSessionHasNoErrors();

    $mealPlan->refresh();
    expect($mealPlan->checked_item_ids)->toBe([1, 2])
        ->and($mealPlan->pantry_item_ids)->toBe([3])
        ->and($mealPlan->checklist_view_mode)->toBe('by-meal');
});
