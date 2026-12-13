<?php

use App\Models\NewRecipe;
use App\Models\User;

function createAdminEditableRecipe(array $overrides = []): NewRecipe
{
    static $counter = 0;
    $counter++;

    return NewRecipe::create(array_merge([
        'name' => "Recipe {$counter}",
        'slug' => "admin-recipe-{$counter}",
        'url' => "https://example.com/admin-recipe-{$counter}",
        'site_domain' => 'example.com',
        'site_name' => 'Example',
        'user_id' => User::factory()->create()->id,
    ], $overrides));
}

test('an admin can view the admin recipes page', function () {
    $admin = User::factory()->create(['is_admin' => true]);
    createAdminEditableRecipe();

    $response = $this
        ->actingAs($admin)
        ->get('/admin/recipes');

    $response->assertOk();
});

test('the admin recipes page lists existing categories and cuisines as options', function () {
    $admin = User::factory()->create(['is_admin' => true]);
    createAdminEditableRecipe(['categories' => ['Dinner', 'Quick'], 'cuisine' => 'Italian']);
    createAdminEditableRecipe(['categories' => ['Breakfast'], 'cuisine' => 'French']);

    $response = $this
        ->actingAs($admin)
        ->get('/admin/recipes');

    $response->assertInertia(
        fn ($page) => $page
            ->where('categoryOptions', ['Breakfast', 'Dinner', 'Quick'])
            ->where('cuisineOptions', ['French', 'Italian']),
    );
});

test('a non-admin cannot view the admin recipes page', function () {
    $user = User::factory()->create(['is_admin' => false]);

    $response = $this
        ->actingAs($user)
        ->get('/admin/recipes');

    $response->assertForbidden();
});

test('a guest cannot view the admin recipes page', function () {
    $response = $this->get('/admin/recipes');

    $response->assertRedirect(route('login'));
});

test('an admin can categorize and tag a recipe', function () {
    $admin = User::factory()->create(['is_admin' => true]);
    $recipe = createAdminEditableRecipe();

    $response = $this
        ->actingAs($admin)
        ->patch("/admin/recipes/{$recipe->slug}", [
            'categories' => ['Dinner', 'Quick'],
            'cuisine' => 'Italian',
            'tags' => ['freezer-friendly', 'kid-approved'],
            'effort' => 'Easy',
        ]);

    $response->assertRedirect();

    $recipe->refresh();

    $this->assertSame(['Dinner', 'Quick'], $recipe->categories);
    $this->assertSame('Dinner, Quick', $recipe->category);
    $this->assertSame('Italian', $recipe->cuisine);
    $this->assertSame(['freezer-friendly', 'kid-approved'], $recipe->tags);
    $this->assertSame('Easy', $recipe->effort);
});

test('categories and cuisine are stored as title case regardless of input casing', function () {
    $admin = User::factory()->create(['is_admin' => true]);
    $recipe = createAdminEditableRecipe();

    $this
        ->actingAs($admin)
        ->patch("/admin/recipes/{$recipe->slug}", [
            'categories' => ['WEEKNIGHT dinner', 'quick'],
            'cuisine' => 'tex-mex',
            'tags' => ['freezer-friendly'],
        ])
        ->assertRedirect();

    $recipe->refresh();

    $this->assertSame(['Weeknight Dinner', 'Quick'], $recipe->categories);
    $this->assertSame('Weeknight Dinner, Quick', $recipe->category);
    $this->assertSame('Tex-Mex', $recipe->cuisine);
});

test('a non-admin cannot update recipe categorization', function () {
    $user = User::factory()->create(['is_admin' => false]);
    $recipe = createAdminEditableRecipe();

    $response = $this
        ->actingAs($user)
        ->patch("/admin/recipes/{$recipe->slug}", [
            'categories' => ['Dinner'],
        ]);

    $response->assertForbidden();
});

test('an invalid effort level is rejected', function () {
    $admin = User::factory()->create(['is_admin' => true]);
    $recipe = createAdminEditableRecipe();

    $response = $this
        ->actingAs($admin)
        ->patch("/admin/recipes/{$recipe->slug}", [
            'categories' => ['Dinner'],
            'effort' => 'Impossible',
        ]);

    $response->assertSessionHasErrors('effort');
});
