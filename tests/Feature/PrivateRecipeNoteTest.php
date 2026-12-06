<?php

use App\Models\NewRecipe;
use App\Models\PrivateRecipeNote;
use App\Models\User;

function createNoteRecipe(array $overrides = []): NewRecipe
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

test('user can add a private note to a recipe', function () {
    $user = User::factory()->create();
    $recipe = createNoteRecipe();

    $response = $this
        ->actingAs($user)
        ->post("/recipes/{$recipe->id}/private-notes", [
            'note' => 'Double the garlic.',
        ]);

    $response->assertSessionHasNoErrors();

    $this->assertDatabaseHas('private_recipe_notes', [
        'new_recipe_id' => $recipe->id,
        'user_id' => $user->id,
        'note' => 'Double the garlic.',
    ]);
});

test('adding a note requires note text', function () {
    $user = User::factory()->create();
    $recipe = createNoteRecipe();

    $response = $this
        ->actingAs($user)
        ->post("/recipes/{$recipe->id}/private-notes", [
            'note' => '',
        ]);

    $response->assertSessionHasErrors('note');
    $this->assertDatabaseCount('private_recipe_notes', 0);
});

test('owner can update their own note', function () {
    $user = User::factory()->create();
    $recipe = createNoteRecipe();

    $note = $recipe->privateNotes()->create([
        'user_id' => $user->id,
        'note' => 'Original note.',
    ]);

    $response = $this
        ->actingAs($user)
        ->patch("/recipes/{$recipe->id}/private-notes/{$note->id}", [
            'note' => 'Updated note.',
        ]);

    $response->assertSessionHasNoErrors();

    $this->assertDatabaseHas('private_recipe_notes', [
        'id' => $note->id,
        'note' => 'Updated note.',
    ]);
});

test('owner can delete their own note', function () {
    $user = User::factory()->create();
    $recipe = createNoteRecipe();

    $note = $recipe->privateNotes()->create([
        'user_id' => $user->id,
        'note' => 'Delete me.',
    ]);

    $response = $this
        ->actingAs($user)
        ->delete("/recipes/{$recipe->id}/private-notes/{$note->id}");

    $response->assertSessionHasNoErrors();

    $this->assertDatabaseMissing('private_recipe_notes', [
        'id' => $note->id,
    ]);
});

test('a user cannot update another users note', function () {
    $owner = User::factory()->create();
    $stranger = User::factory()->create();
    $recipe = createNoteRecipe();

    $note = $recipe->privateNotes()->create([
        'user_id' => $owner->id,
        'note' => 'Owner only.',
    ]);

    $response = $this
        ->actingAs($stranger)
        ->patch("/recipes/{$recipe->id}/private-notes/{$note->id}", [
            'note' => 'Hijacked note.',
        ]);

    $response->assertForbidden();

    $this->assertDatabaseHas('private_recipe_notes', [
        'id' => $note->id,
        'note' => 'Owner only.',
    ]);
});

test('a user cannot delete another users note', function () {
    $owner = User::factory()->create();
    $stranger = User::factory()->create();
    $recipe = createNoteRecipe();

    $note = $recipe->privateNotes()->create([
        'user_id' => $owner->id,
        'note' => 'Owner only.',
    ]);

    $response = $this
        ->actingAs($stranger)
        ->delete("/recipes/{$recipe->id}/private-notes/{$note->id}");

    $response->assertForbidden();

    $this->assertDatabaseHas('private_recipe_notes', [
        'id' => $note->id,
    ]);
});

test('a note cannot be edited through a recipe it does not belong to', function () {
    $user = User::factory()->create();
    $recipeOne = createNoteRecipe();
    $recipeTwo = createNoteRecipe();

    $note = $recipeOne->privateNotes()->create([
        'user_id' => $user->id,
        'note' => 'Belongs to recipe one.',
    ]);

    $response = $this
        ->actingAs($user)
        ->patch("/recipes/{$recipeTwo->id}/private-notes/{$note->id}", [
            'note' => 'Should not apply.',
        ]);

    $response->assertForbidden();
});
