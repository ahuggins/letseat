<?php

use App\Models\User;

test('user can list their own chrome extension tokens', function () {
    $user = User::factory()->create();
    $user->createToken('chrome-extension:My Laptop', ['extension:me']);
    $user->createToken('some-other-token', ['extension:me']);

    $response = $this
        ->actingAs($user)
        ->get('/profile/extension-tokens');

    $response->assertOk();
    $response->assertJsonCount(1, 'tokens');
    $response->assertJsonPath('tokens.0.name', 'chrome-extension:My Laptop');
});

test('user can create a new extension token', function () {
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->post('/profile/extension-tokens', [
            'name' => 'Work Laptop',
        ]);

    $response->assertCreated();
    $response->assertJsonStructure(['token', 'name', 'message']);
    $response->assertJsonPath('name', 'chrome-extension:Work Laptop');

    $this->assertDatabaseHas('personal_access_tokens', [
        'tokenable_id' => $user->id,
        'name' => 'chrome-extension:Work Laptop',
    ]);
});

test('created extension tokens are limited to extension abilities', function () {
    $user = User::factory()->create();

    $this
        ->actingAs($user)
        ->post('/profile/extension-tokens', [
            'name' => 'Work Laptop',
        ]);

    $token = $user->tokens()->first();

    expect($token->abilities)->toBe([
        'extension:me',
        'recipe:preview',
        'recipe:import',
    ]);
});

test('user can revoke their own extension token', function () {
    $user = User::factory()->create();
    $token = $user->createToken('chrome-extension:Old Laptop', ['extension:me']);

    $response = $this
        ->actingAs($user)
        ->delete("/profile/extension-tokens/{$token->accessToken->id}");

    $response->assertOk();
    $response->assertJson(['revoked' => true]);

    $this->assertDatabaseMissing('personal_access_tokens', [
        'id' => $token->accessToken->id,
    ]);
});

test('user cannot revoke another users extension token', function () {
    $owner = User::factory()->create();
    $stranger = User::factory()->create();
    $token = $owner->createToken('chrome-extension:Owner Laptop', ['extension:me']);

    $response = $this
        ->actingAs($stranger)
        ->delete("/profile/extension-tokens/{$token->accessToken->id}");

    $response->assertNotFound();

    $this->assertDatabaseHas('personal_access_tokens', [
        'id' => $token->accessToken->id,
    ]);
});
