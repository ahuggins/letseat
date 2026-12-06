<?php

use App\Models\NewRecipe;
use App\Models\User;
use App\Services\PantrySuggestionService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

function normalizeTermForTest(string $value): string
{
    return trim(strtolower($value));
}

function makeRecipeForTest(array $overrides = []): NewRecipe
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
        'cuisine' => 'American',
        'ingredients' => ['chicken breast', 'rice'],
    ], $overrides));
}

test('returns no suggestions when there are no pantry items', function () {
    $service = new PantrySuggestionService();

    $result = $service->buildSuggestions(
        '',
        '',
        'strict',
        collect(),
        collect(),
        collect(),
        normalizeTermForTest(...)
    );

    expect($result)->toBeEmpty();
});

test('strict mode only includes recipes that use every manual pantry item', function () {
    makeRecipeForTest(['name' => 'Uses both', 'ingredients' => ['chicken breast', 'rice']]);
    makeRecipeForTest(['name' => 'Uses one', 'ingredients' => ['chicken breast', 'broccoli']]);

    $service = new PantrySuggestionService();
    $manualItems = collect(['chicken', 'rice']);

    $result = $service->buildSuggestions(
        '',
        '',
        'strict',
        $manualItems,
        $manualItems,
        collect(),
        normalizeTermForTest(...)
    );

    expect($result->pluck('name')->all())->toBe(['Uses both']);
});

test('loose mode includes recipes that use at least one manual pantry item', function () {
    makeRecipeForTest(['name' => 'Uses both', 'ingredients' => ['chicken breast', 'rice']]);
    makeRecipeForTest(['name' => 'Uses one', 'ingredients' => ['chicken breast', 'broccoli']]);
    makeRecipeForTest(['name' => 'Uses none', 'ingredients' => ['tofu', 'broccoli']]);

    $service = new PantrySuggestionService();
    $manualItems = collect(['chicken', 'rice']);

    $result = $service->buildSuggestions(
        '',
        '',
        'loose',
        $manualItems,
        $manualItems,
        collect(),
        normalizeTermForTest(...)
    );

    expect($result->pluck('name')->sort()->values()->all())->toBe(['Uses both', 'Uses one']);
});

test('without manual input, any ingredient match is enough regardless of match mode', function () {
    makeRecipeForTest(['name' => 'Has rice', 'ingredients' => ['chicken breast', 'rice']]);
    makeRecipeForTest(['name' => 'No match', 'ingredients' => ['tofu', 'broccoli']]);

    $service = new PantrySuggestionService();
    $staplePantryItems = collect(['rice']);

    $result = $service->buildSuggestions(
        '',
        '',
        'strict',
        $staplePantryItems,
        collect(),
        collect(),
        normalizeTermForTest(...)
    );

    expect($result->pluck('name')->all())->toBe(['Has rice']);
});

test('filters suggestions by category and cuisine', function () {
    makeRecipeForTest(['name' => 'Dinner recipe', 'category' => 'Dinner', 'cuisine' => 'Italian']);
    makeRecipeForTest(['name' => 'Breakfast recipe', 'category' => 'Breakfast', 'cuisine' => 'American']);

    $service = new PantrySuggestionService();
    $pantryItems = collect(['chicken', 'rice']);

    $result = $service->buildSuggestions(
        'Dinner',
        'Italian',
        'strict',
        $pantryItems,
        collect(),
        collect(),
        normalizeTermForTest(...)
    );

    expect($result->pluck('name')->all())->toBe(['Dinner recipe']);
});

test('computes match percent and splits matched from missing ingredients', function () {
    makeRecipeForTest([
        'name' => 'Half match',
        'ingredients' => ['chicken breast', 'broccoli'],
    ]);

    $service = new PantrySuggestionService();
    $pantryItems = collect(['chicken']);

    $result = $service->buildSuggestions(
        '',
        '',
        'strict',
        $pantryItems,
        collect(),
        collect(),
        normalizeTermForTest(...)
    );

    $suggestion = $result->first();

    expect($suggestion['match_percent'])->toBe(50)
        ->and($suggestion['matched_count'])->toBe(1)
        ->and($suggestion['missing_count'])->toBe(1)
        ->and($suggestion['matched_ingredients']->all())->toBe(['chicken breast'])
        ->and($suggestion['missing_ingredients']->all())->toBe(['broccoli']);
});

test('flags recipes already in the current meal plan', function () {
    $recipe = makeRecipeForTest(['name' => 'Already planned', 'ingredients' => ['chicken breast']]);

    $service = new PantrySuggestionService();
    $pantryItems = collect(['chicken']);

    $result = $service->buildSuggestions(
        '',
        '',
        'strict',
        $pantryItems,
        collect(),
        collect([$recipe->id]),
        normalizeTermForTest(...)
    );

    expect($result->first()['in_current_meal_plan'])->toBeTrue();
});

test('limits suggestions to 30 results', function () {
    for ($i = 0; $i < 35; $i++) {
        makeRecipeForTest(['name' => "Chicken recipe {$i}", 'ingredients' => ['chicken breast']]);
    }

    $service = new PantrySuggestionService();
    $pantryItems = collect(['chicken']);

    $result = $service->buildSuggestions(
        '',
        '',
        'strict',
        $pantryItems,
        collect(),
        collect(),
        normalizeTermForTest(...)
    );

    expect($result)->toHaveCount(30);
});

test('suggestion payload omits internal sorting fields', function () {
    makeRecipeForTest(['name' => 'Clean payload', 'ingredients' => ['chicken breast']]);

    $service = new PantrySuggestionService();
    $pantryItems = collect(['chicken']);

    $result = $service->buildSuggestions(
        '',
        '',
        'strict',
        $pantryItems,
        collect(),
        collect(),
        normalizeTermForTest(...)
    );

    expect($result->first())->not->toHaveKeys([
        'score',
        'manual_matched_count',
        'manual_pantry_items_matched_count',
        'manual_pantry_items_total',
        'uses_all_manual_pantry_items',
    ]);
});
