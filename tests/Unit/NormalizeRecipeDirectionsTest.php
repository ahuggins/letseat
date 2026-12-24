<?php

use App\Actions\NormalizeRecipeData;

function normalizedDirections(array $steps): array
{
    $result = (new NormalizeRecipeData)->normalize([
        'name' => 'Test',
        'content' => json_encode([]),
        'ingredients' => json_encode([]),
        'directions' => json_encode(array_map(
            fn (string $text) => ['@type' => 'HowToStep', 'text' => $text],
            $steps,
        )),
    ], 'https://example.com/test');

    return $result['directions'];
}

test('a single step with inline numbers is split into separate steps', function () {
    $text = '1. in a bowl, toss together the chicken. Let sit 5-10 minutes. 2. Heat the oil in a skillet.'
        ."\u{00a0}Add the chicken. 3. Add the onion and cook 5 minutes. Season with salt and pepper.4. Serve with rice. Enjoy!";

    expect(normalizedDirections([$text]))->toBe([
        'In a bowl, toss together the chicken. Let sit 5-10 minutes.',
        "Heat the oil in a skillet.\u{00a0}Add the chicken.",
        'Add the onion and cook 5 minutes. Season with salt and pepper.',
        'Serve with rice. Enjoy!',
    ]);
});

test('plain steps and non-sequential numbers are left alone', function () {
    $steps = ['Mix 2. Cups of flour.', '1. Not followed by a second step.'];

    expect(normalizedDirections($steps))->toBe($steps);
    expect(normalizedDirections(['Bake at 350. 2. Cool.']))->toBe(['Bake at 350. 2. Cool.']);
});

test('decimal quantities are not mistaken for step markers', function () {
    $text = '1. Add 1. 2.5 cups of water. 2. Stir well.';

    expect(normalizedDirections([$text]))->toBe(['Add 1. 2.5 cups of water.', 'Stir well.']);
});
