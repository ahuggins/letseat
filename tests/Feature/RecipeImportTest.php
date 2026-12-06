<?php

use App\Actions\GetNewRecipe;
use App\Models\NewRecipe;
use App\Models\User;

test('recipe import page loads', function () {
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->get('/recipe');

    $response->assertOk();
});

test('previewing a recipe without a valid url fails validation', function () {
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->postJson('/recipe/preview', [
            'url' => 'not-a-url',
        ]);

    $response->assertStatus(422);
    $response->assertInvalid('url');
});

test('importing a recipe redirects to add-recipe with the imported recipe id', function () {
    $user = User::factory()->create();

    $recipe = NewRecipe::create([
        'name' => 'Imported Recipe',
        'slug' => 'imported-recipe',
        'url' => 'https://example.com/imported-recipe',
        'site_domain' => 'example.com',
        'site_name' => 'Example',
        'user_id' => $user->id,
    ]);

    $this->mock(GetNewRecipe::class, function ($mock) use ($recipe) {
        $mock->shouldReceive('execute')
            ->once()
            ->andReturn($recipe);
    });

    $response = $this
        ->actingAs($user)
        ->post('/recipe', [
            'url' => 'https://example.com/imported-recipe',
        ]);

    $response->assertRedirect("/add-recipe?imported_recipe_id={$recipe->id}");
});

test('importing a recipe that fails to parse returns a validation error', function () {
    $user = User::factory()->create();

    $this->mock(GetNewRecipe::class, function ($mock) {
        $mock->shouldReceive('execute')
            ->once()
            ->andThrow(new RuntimeException('Could not find recipe schema on this page.'));
    });

    $response = $this
        ->actingAs($user)
        ->post('/recipe', [
            'url' => 'https://example.com/not-a-recipe',
        ]);

    $response->assertSessionHasErrors('url');
});
