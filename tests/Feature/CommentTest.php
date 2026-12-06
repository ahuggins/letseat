<?php

use App\Models\NewRecipe;
use App\Models\User;

function createCommentRecipe(array $overrides = []): NewRecipe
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

test('user can comment on a recipe', function () {
    $user = User::factory()->create();
    $recipe = createCommentRecipe();

    $response = $this
        ->actingAs($user)
        ->post("/comment/new-recipe/{$recipe->id}", [
            'comment' => 'This was delicious!',
        ]);

    $response->assertRedirect();

    $this->assertDatabaseHas('comments', [
        'commentable_type' => NewRecipe::class,
        'commentable_id' => $recipe->id,
        'user_id' => $user->id,
        'comment' => 'This was delicious!',
        'is_approved' => true,
    ]);
});

test('commenting on an unknown model type returns without creating a comment', function () {
    $user = User::factory()->create();
    $recipe = createCommentRecipe();

    $response = $this
        ->actingAs($user)
        ->post("/comment/unknown-model/{$recipe->id}", [
            'comment' => 'This should not be saved.',
        ]);

    $response->assertOk();
    $this->assertDatabaseCount('comments', 0);
});

test('commenting on a nonexistent recipe redirects back without creating a comment', function () {
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->post('/comment/new-recipe/999999', [
            'comment' => 'This should not be saved.',
        ]);

    $response->assertRedirect();
    $this->assertDatabaseCount('comments', 0);
});
