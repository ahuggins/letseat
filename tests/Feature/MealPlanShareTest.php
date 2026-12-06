<?php

use App\Models\MealPlan;
use App\Models\MealPlanShare;
use App\Models\User;

test('user can share meal plans with another user by email', function () {
    $owner = User::factory()->create();
    $viewer = User::factory()->create();

    $response = $this
        ->actingAs($owner)
        ->post('/profile/meal-plan-shares', [
            'email' => $viewer->email,
        ]);

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect('/profile');

    $this->assertDatabaseHas('meal_plan_shares', [
        'owner_user_id' => $owner->id,
        'viewer_user_id' => $viewer->id,
        'status' => MealPlanShare::STATUS_PENDING,
    ]);
});

test('sharing meal plans with an unknown email fails validation', function () {
    $owner = User::factory()->create();

    $response = $this
        ->actingAs($owner)
        ->post('/profile/meal-plan-shares', [
            'email' => 'nobody@example.com',
        ]);

    $response->assertSessionHasErrors('email', null, 'storeMealPlanShare');

    $this->assertDatabaseMissing('meal_plan_shares', [
        'owner_user_id' => $owner->id,
    ]);
});

test('user cannot share meal plans with themselves', function () {
    $owner = User::factory()->create();

    $response = $this
        ->actingAs($owner)
        ->post('/profile/meal-plan-shares', [
            'email' => $owner->email,
        ]);

    $response->assertSessionHasErrors('email', null, 'storeMealPlanShare');

    $this->assertDatabaseMissing('meal_plan_shares', [
        'owner_user_id' => $owner->id,
        'viewer_user_id' => $owner->id,
    ]);
});

test('user cannot send a duplicate invite when the other user already invited them', function () {
    $owner = User::factory()->create();
    $viewer = User::factory()->create();

    MealPlanShare::create([
        'owner_user_id' => $viewer->id,
        'viewer_user_id' => $owner->id,
        'status' => MealPlanShare::STATUS_PENDING,
    ]);

    $response = $this
        ->actingAs($owner)
        ->post('/profile/meal-plan-shares', [
            'email' => $viewer->email,
        ]);

    $response->assertSessionHasErrors('email', null, 'storeMealPlanShare');

    $this->assertDatabaseMissing('meal_plan_shares', [
        'owner_user_id' => $owner->id,
        'viewer_user_id' => $viewer->id,
    ]);
});

test('user can stop sharing meal plans with another user', function () {
    $owner = User::factory()->create();
    $viewer = User::factory()->create();

    MealPlanShare::create([
        'owner_user_id' => $owner->id,
        'viewer_user_id' => $viewer->id,
    ]);

    $response = $this
        ->actingAs($owner)
        ->delete("/profile/meal-plan-shares/{$viewer->id}");

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect('/profile');

    $this->assertDatabaseMissing('meal_plan_shares', [
        'owner_user_id' => $owner->id,
        'viewer_user_id' => $viewer->id,
    ]);
});

test('invited user can accept a meal plan invite', function () {
    $owner = User::factory()->create();
    $viewer = User::factory()->create();

    MealPlanShare::create([
        'owner_user_id' => $owner->id,
        'viewer_user_id' => $viewer->id,
        'status' => MealPlanShare::STATUS_PENDING,
    ]);

    $response = $this
        ->actingAs($viewer)
        ->patch("/profile/meal-plan-shares/{$owner->id}/accept");

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect('/profile');

    $this->assertDatabaseHas('meal_plan_shares', [
        'owner_user_id' => $owner->id,
        'viewer_user_id' => $viewer->id,
        'status' => MealPlanShare::STATUS_ACCEPTED,
    ]);
});

test('invited user can decline a meal plan invite', function () {
    $owner = User::factory()->create();
    $viewer = User::factory()->create();

    MealPlanShare::create([
        'owner_user_id' => $owner->id,
        'viewer_user_id' => $viewer->id,
        'status' => MealPlanShare::STATUS_PENDING,
    ]);

    $response = $this
        ->actingAs($viewer)
        ->delete("/profile/meal-plan-shares/{$owner->id}/decline");

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect('/profile');

    $this->assertDatabaseMissing('meal_plan_shares', [
        'owner_user_id' => $owner->id,
        'viewer_user_id' => $viewer->id,
    ]);
});

test('viewer can leave an accepted meal plan share', function () {
    $owner = User::factory()->create();
    $viewer = User::factory()->create();

    MealPlanShare::create([
        'owner_user_id' => $owner->id,
        'viewer_user_id' => $viewer->id,
        'status' => MealPlanShare::STATUS_ACCEPTED,
        'accepted_at' => now(),
    ]);

    $response = $this
        ->actingAs($viewer)
        ->delete("/profile/meal-plan-shares/{$owner->id}/leave");

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect('/profile');

    $this->assertDatabaseMissing('meal_plan_shares', [
        'owner_user_id' => $owner->id,
        'viewer_user_id' => $viewer->id,
    ]);
});

test('pending invite does not grant access to the owner meal plan', function () {
    $owner = User::factory()->create();
    $viewer = User::factory()->create();

    $mealPlan = MealPlan::create([
        'user_id' => $owner->id,
        'name' => 'Week 1',
        'week_start' => now()->startOfWeek(),
        'week_end' => now()->endOfWeek(),
    ]);

    MealPlanShare::create([
        'owner_user_id' => $owner->id,
        'viewer_user_id' => $viewer->id,
        'status' => MealPlanShare::STATUS_PENDING,
    ]);

    $forbiddenResponse = $this
        ->actingAs($viewer)
        ->get("/meal-planning/{$mealPlan->id}/edit");

    $forbiddenResponse->assertForbidden();

    MealPlanShare::query()
        ->where('owner_user_id', $owner->id)
        ->where('viewer_user_id', $viewer->id)
        ->update([
            'status' => MealPlanShare::STATUS_ACCEPTED,
            'accepted_at' => now(),
        ]);

    $allowedResponse = $this
        ->actingAs($viewer)
        ->get("/meal-planning/{$mealPlan->id}/edit");

    $allowedResponse->assertOk();
});
