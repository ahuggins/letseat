<?php

use App\Models\NewRecipe;
use App\Models\PrivateRecipeNote;
use App\Models\User;

function createDeletableRecipe(array $overrides = []): NewRecipe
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

test('an admin can delete a recipe', function () {
    $admin = User::factory()->create(['is_admin' => true]);
    $recipe = createDeletableRecipe();

    $response = $this
        ->actingAs($admin)
        ->delete("/recipe/{$recipe->slug}");

    $response->assertRedirect(route('recipes'));

    $this->assertDatabaseMissing('new_recipes', [
        'id' => $recipe->id,
    ]);
});

test('deleting a recipe also removes its favorites, mades, private notes, and comments', function () {
    $admin = User::factory()->create(['is_admin' => true]);
    $otherUser = User::factory()->create();
    $recipe = createDeletableRecipe();

    $otherUser->favoriteRecipes()->attach($recipe->id);
    $otherUser->madeRecipes()->attach($recipe->id);
    PrivateRecipeNote::create([
        'user_id' => $otherUser->id,
        'new_recipe_id' => $recipe->id,
        'note' => 'Great recipe',
    ]);
    $recipe->commentAsUser($otherUser, 'Loved it');

    $this
        ->actingAs($admin)
        ->delete("/recipe/{$recipe->slug}");

    $this->assertDatabaseMissing('new_recipe_favorites', ['new_recipe_id' => $recipe->id]);
    $this->assertDatabaseMissing('new_recipe_mades', ['new_recipe_id' => $recipe->id]);
    $this->assertDatabaseMissing('private_recipe_notes', ['new_recipe_id' => $recipe->id]);
    $this->assertDatabaseMissing('comments', [
        'commentable_type' => NewRecipe::class,
        'commentable_id' => $recipe->id,
    ]);
});

test('a non-admin user cannot delete a recipe', function () {
    $user = User::factory()->create(['is_admin' => false]);
    $recipe = createDeletableRecipe();

    $response = $this
        ->actingAs($user)
        ->delete("/recipe/{$recipe->slug}");

    $response->assertForbidden();

    $this->assertDatabaseHas('new_recipes', [
        'id' => $recipe->id,
    ]);
});

test('a guest cannot delete a recipe', function () {
    $recipe = createDeletableRecipe();

    $response = $this->delete("/recipe/{$recipe->slug}");

    $response->assertRedirect(route('login'));

    $this->assertDatabaseHas('new_recipes', [
        'id' => $recipe->id,
    ]);
});
