<?php

use App\Models\NewRecipe;
use App\Models\PrivateNoteShare;
use App\Models\User;

test('user can share private notes with another user by email', function () {
    $owner = User::factory()->create();
    $viewer = User::factory()->create();

    $response = $this
        ->actingAs($owner)
        ->post('/profile/note-shares', [
            'email' => $viewer->email,
        ]);

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect('/profile');

    $this->assertDatabaseHas('private_note_shares', [
        'owner_user_id' => $owner->id,
        'viewer_user_id' => $viewer->id,
        'status' => PrivateNoteShare::STATUS_PENDING,
    ]);
});

test('sharing notes with an unknown email fails validation', function () {
    $owner = User::factory()->create();

    $response = $this
        ->actingAs($owner)
        ->post('/profile/note-shares', [
            'email' => 'nobody@example.com',
        ]);

    $response->assertSessionHasErrors('email', null, 'storeNoteShare');

    $this->assertDatabaseMissing('private_note_shares', [
        'owner_user_id' => $owner->id,
    ]);
});

test('user cannot share notes with themselves', function () {
    $owner = User::factory()->create();

    $response = $this
        ->actingAs($owner)
        ->post('/profile/note-shares', [
            'email' => $owner->email,
        ]);

    $response->assertSessionHasErrors('email', null, 'storeNoteShare');

    $this->assertDatabaseMissing('private_note_shares', [
        'owner_user_id' => $owner->id,
        'viewer_user_id' => $owner->id,
    ]);
});

test('user cannot send a duplicate note invite when the other user already invited them', function () {
    $owner = User::factory()->create();
    $viewer = User::factory()->create();

    PrivateNoteShare::create([
        'owner_user_id' => $viewer->id,
        'viewer_user_id' => $owner->id,
        'status' => PrivateNoteShare::STATUS_PENDING,
    ]);

    $response = $this
        ->actingAs($owner)
        ->post('/profile/note-shares', [
            'email' => $viewer->email,
        ]);

    $response->assertSessionHasErrors('email', null, 'storeNoteShare');

    $this->assertDatabaseMissing('private_note_shares', [
        'owner_user_id' => $owner->id,
        'viewer_user_id' => $viewer->id,
    ]);
});

test('user can stop sharing notes with another user', function () {
    $owner = User::factory()->create();
    $viewer = User::factory()->create();

    PrivateNoteShare::create([
        'owner_user_id' => $owner->id,
        'viewer_user_id' => $viewer->id,
    ]);

    $response = $this
        ->actingAs($owner)
        ->delete("/profile/note-shares/{$viewer->id}");

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect('/profile');

    $this->assertDatabaseMissing('private_note_shares', [
        'owner_user_id' => $owner->id,
        'viewer_user_id' => $viewer->id,
    ]);
});

test('invited user can accept a note share invite', function () {
    $owner = User::factory()->create();
    $viewer = User::factory()->create();

    PrivateNoteShare::create([
        'owner_user_id' => $owner->id,
        'viewer_user_id' => $viewer->id,
        'status' => PrivateNoteShare::STATUS_PENDING,
    ]);

    $response = $this
        ->actingAs($viewer)
        ->patch("/profile/note-shares/{$owner->id}/accept");

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect('/profile');

    $this->assertDatabaseHas('private_note_shares', [
        'owner_user_id' => $owner->id,
        'viewer_user_id' => $viewer->id,
        'status' => PrivateNoteShare::STATUS_ACCEPTED,
    ]);
});

test('invited user can decline a note share invite', function () {
    $owner = User::factory()->create();
    $viewer = User::factory()->create();

    PrivateNoteShare::create([
        'owner_user_id' => $owner->id,
        'viewer_user_id' => $viewer->id,
        'status' => PrivateNoteShare::STATUS_PENDING,
    ]);

    $response = $this
        ->actingAs($viewer)
        ->delete("/profile/note-shares/{$owner->id}/decline");

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect('/profile');

    $this->assertDatabaseMissing('private_note_shares', [
        'owner_user_id' => $owner->id,
        'viewer_user_id' => $viewer->id,
    ]);
});

test('viewer can leave an accepted note share', function () {
    $owner = User::factory()->create();
    $viewer = User::factory()->create();

    PrivateNoteShare::create([
        'owner_user_id' => $owner->id,
        'viewer_user_id' => $viewer->id,
        'status' => PrivateNoteShare::STATUS_ACCEPTED,
        'accepted_at' => now(),
    ]);

    $response = $this
        ->actingAs($viewer)
        ->delete("/profile/note-shares/{$owner->id}/leave");

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect('/profile');

    $this->assertDatabaseMissing('private_note_shares', [
        'owner_user_id' => $owner->id,
        'viewer_user_id' => $viewer->id,
    ]);
});

test('viewer only sees shared notes once the note share is accepted', function () {
    $owner = User::factory()->create();
    $viewer = User::factory()->create();

    $recipe = NewRecipe::create([
        'name' => 'Pasta',
        'slug' => 'pasta',
        'url' => 'https://example.com/pasta',
        'site_domain' => 'example.com',
        'site_name' => 'Example',
        'user_id' => $owner->id,
    ]);

    $recipe->privateNotes()->create([
        'user_id' => $owner->id,
        'note' => 'Use extra garlic next time.',
    ]);

    PrivateNoteShare::create([
        'owner_user_id' => $owner->id,
        'viewer_user_id' => $viewer->id,
        'status' => PrivateNoteShare::STATUS_PENDING,
    ]);

    $pendingResponse = $this
        ->actingAs($viewer)
        ->get("/recipe/{$recipe->slug}");

    $pendingResponse
        ->assertOk()
        ->assertInertia(fn ($page) => $page->has('sharedNotes', 0));

    PrivateNoteShare::query()
        ->where('owner_user_id', $owner->id)
        ->where('viewer_user_id', $viewer->id)
        ->update([
            'status' => PrivateNoteShare::STATUS_ACCEPTED,
            'accepted_at' => now(),
        ]);

    $acceptedResponse = $this
        ->actingAs($viewer)
        ->get("/recipe/{$recipe->slug}");

    $acceptedResponse
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->has('sharedNotes', 1)
            ->where('sharedNotes.0.note', 'Use extra garlic next time.')
        );
});
