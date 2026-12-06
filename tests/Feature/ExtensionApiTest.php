<?php

use App\Actions\GetNewRecipe;
use App\Models\NewRecipe;
use App\Models\User;

function withExtensionToken(User $user, array $abilities = ['extension:me', 'recipe:preview', 'recipe:import'])
{
    $token = $user->createToken('chrome-extension:test', $abilities);

    return ['Authorization' => "Bearer {$token->plainTextToken}"];
}

test('me endpoint returns the authenticated users info with a valid token', function () {
    $user = User::factory()->create();
    $headers = withExtensionToken($user);

    $response = $this
        ->withHeaders($headers)
        ->getJson('/api/extension/me');

    $response->assertOk();
    $response->assertJson([
        'id' => $user->id,
        'name' => $user->name,
        'email' => $user->email,
    ]);
});

test('me endpoint rejects a request without a token', function () {
    $response = $this->getJson('/api/extension/me');

    $response->assertUnauthorized();
});

test('me endpoint rejects a token missing the extension:me ability', function () {
    $user = User::factory()->create();
    $headers = withExtensionToken($user, ['recipe:preview']);

    $response = $this
        ->withHeaders($headers)
        ->getJson('/api/extension/me');

    $response->assertForbidden();
});

test('using a token updates its last_used_at timestamp', function () {
    $user = User::factory()->create();
    $token = $user->createToken('chrome-extension:test', ['extension:me']);

    expect($token->accessToken->last_used_at)->toBeNull();

    $this
        ->withHeaders(['Authorization' => "Bearer {$token->plainTextToken}"])
        ->getJson('/api/extension/me');

    expect($token->accessToken->fresh()->last_used_at)->not->toBeNull();
});

test('preview endpoint returns parsed recipe data for a valid token', function () {
    $user = User::factory()->create();
    $headers = withExtensionToken($user);

    $this->mock(GetNewRecipe::class, function ($mock) {
        $mock->shouldReceive('preview')
            ->once()
            ->andReturn(['name' => 'Preview Recipe']);
    });

    $response = $this
        ->withHeaders($headers)
        ->postJson('/api/extension/recipe/preview', [
            'url' => 'https://example.com/recipe',
        ]);

    $response->assertOk();
    $response->assertJson([
        'parseable' => true,
        'preview' => ['name' => 'Preview Recipe'],
    ]);
});

test('preview endpoint returns a graceful error when parsing fails', function () {
    $user = User::factory()->create();
    $headers = withExtensionToken($user);

    $this->mock(GetNewRecipe::class, function ($mock) {
        $mock->shouldReceive('preview')
            ->once()
            ->andThrow(new RuntimeException('Could not parse this page.'));
    });

    $response = $this
        ->withHeaders($headers)
        ->postJson('/api/extension/recipe/preview', [
            'url' => 'https://example.com/recipe',
        ]);

    $response->assertStatus(422);
    $response->assertJson([
        'parseable' => false,
        'message' => 'Could not parse this page.',
    ]);
});

test('preview endpoint requires the recipe:preview ability', function () {
    $user = User::factory()->create();
    $headers = withExtensionToken($user, ['extension:me']);

    $response = $this
        ->withHeaders($headers)
        ->postJson('/api/extension/recipe/preview', [
            'url' => 'https://example.com/recipe',
        ]);

    $response->assertForbidden();
});

test('import endpoint creates a recipe and returns its url', function () {
    $user = User::factory()->create();
    $headers = withExtensionToken($user);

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
        ->withHeaders($headers)
        ->postJson('/api/extension/recipe/import', [
            'url' => 'https://example.com/imported-recipe',
        ]);

    $response->assertOk();
    $response->assertJson([
        'imported' => true,
        'recipe_id' => $recipe->id,
        'recipe_slug' => $recipe->slug,
    ]);
});

test('import endpoint returns a validation error when import fails', function () {
    $user = User::factory()->create();
    $headers = withExtensionToken($user);

    $this->mock(GetNewRecipe::class, function ($mock) {
        $mock->shouldReceive('execute')
            ->once()
            ->andThrow(new RuntimeException('Unable to import.'));
    });

    $response = $this
        ->withHeaders($headers)
        ->postJson('/api/extension/recipe/import', [
            'url' => 'https://example.com/recipe',
        ]);

    $response->assertStatus(422);
    $response->assertJsonValidationErrors('url');
});

test('import endpoint requires the recipe:import ability', function () {
    $user = User::factory()->create();
    $headers = withExtensionToken($user, ['extension:me']);

    $response = $this
        ->withHeaders($headers)
        ->postJson('/api/extension/recipe/import', [
            'url' => 'https://example.com/recipe',
        ]);

    $response->assertForbidden();
});
