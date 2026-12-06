<?php

namespace Tests\Unit\Ingredients;

use App\Support\Ingredients\IngredientParser;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use Tests\TestCase;

class IngredientParserTest extends TestCase
{
    #[Test]
    #[DataProvider('quantityAndUnitCases')]
    public function it_parses_quantity_unit_and_name(string $input, ?float $expectedQty, ?string $expectedUnit, string $expectedName): void
    {
        $result = IngredientParser::parse($input);

        if ($expectedQty === null) {
            $this->assertNull($result->quantity);
        } else {
            $this->assertEqualsWithDelta($expectedQty, $result->quantity, 0.0001);
        }

        $this->assertSame($expectedUnit, $result->unit);
        $this->assertSame($expectedName, $result->name);
    }

    public static function quantityAndUnitCases(): array
    {
        return [
            'simple' => ['1 teaspoon dried oregano', 1.0, 'teaspoon', 'dried oregano'],
            'unicode fraction' => ['½ teaspoon dried oregano', 0.5, 'teaspoon', 'dried oregano'],
            'mixed number' => ['1 ½ cups cooked black beans', 1.5, 'cup', 'cooked black beans'],
            'ascii fraction' => ['1/3 cup extra virgin olive oil', 1 / 3, 'cup', 'extra virgin olive oil'],
            'decimal' => ['1.5 cups Cucumber (chopped)', 1.5, 'cup', 'Cucumber'],
            'hyphen range' => ['3-4 Tbsp vegan BBQ sauce', 3.5, 'tablespoon', 'vegan BBQ sauce'],
            'word range' => ['15 to 20 fresh curry leaves', 17.5, null, 'curry leaves'],
            'en dash range' => ['¼ – ½ teaspoon cayenne', 0.375, 'teaspoon', 'cayenne'],
            'unit after noun' => ['4 garlic cloves', 4.0, 'clove', 'garlic'],
            'unit before noun' => ['4 cloves garlic', 4.0, 'clove', 'garlic'],
            'clove with of connector' => ['2 cloves of garlic', 2.0, 'clove', 'garlic'],
            'measure word' => ['pinch sea salt', null, 'pinch', 'sea salt'],
            'measure word w/of' => ['Pinch of salt', null, 'pinch', 'salt'],
            'no quantity at all' => ['sea salt & black pepper', null, null, 'sea salt & black pepper'],
            'html entity' => ['sea salt &amp; black pepper', null, null, 'sea salt & black pepper'],
            'trailing modifier' => ['1 garlic clove (minced)', 1.0, 'clove', 'garlic'],
            'double parens' => ['1 cup raw walnuts ((or sub bread crumbs))', 1.0, 'cup', 'raw walnuts'],
            'unit conversion paren dropped' => ['2 lbs potatoes (900 grams)', 2.0, 'pound', 'potatoes'],
            'trailing free text no comma' => ['3 cloves garlic finely chopped', 3.0, 'clove', 'garlic'],
            'trailing free text with comma' => ['3 garlic cloves, roughly chopped', 3.0, 'clove', 'garlic'],
            'optional prefix' => ['Optional: fresh spinach', null, null, 'fresh spinach'],
            'size word stripped' => ['2 large garlic cloves', 2.0, 'clove', 'garlic'],
            'size word with comma and parens' => ['1 large garlic clove, (chopped)', 1.0, 'clove', 'garlic'],
            'head is always a plain unit' => ['1 small head of cauliflower', 1.0, 'head', 'cauliflower'],
            'bulb is always a plain unit' => ['1 garlic bulb', 1.0, 'bulb', 'garlic'],
            'rib adjacent to celery is a unit' => ['3 celery ribs', 3.0, 'rib', 'celery'],
            'ribs without celery stays the ingredient' => ['2 lbs pork ribs', 2.0, 'pound', 'pork ribs'],
            'bay leaf stays a compound name' => ['1 bay leaf', 1.0, null, 'bay leaf'],
            'curry leaves stays a compound name' => ['15 fresh curry leaves', 15.0, null, 'curry leaves'],
            'mint leaves, unit buried mid-sentence' => ['1 big handful of fresh mint leaves', 1.0, 'leaf', 'big handful of fresh mint'],
            'thyme leaves stays intact when a real unit is present' => ['1 tablespoon fresh thyme leaves', 1.0, 'tablespoon', 'fresh thyme leaves'],
            'celery stalk after the noun' => ['2 celery stalks (diced)', 2.0, 'stalk', 'celery'],
            'wedge after the noun' => ['2 lemon wedges', 2.0, 'wedge', 'lemon'],
        ];
    }

    #[Test]
    #[DataProvider('neverThrowsCases')]
    public function it_never_throws_on_unusual_lines(string $input): void
    {
        $result = IngredientParser::parse($input);

        $this->assertNotSame('', $result->name);
    }

    public static function neverThrowsCases(): array
    {
        return [
            'or alternative' => ['1 teaspoon minced garlic or 2 cloves'],
            'plus combo' => ['1 head garlic + 2 cloves'],
            'malformed range' => ['1 – 15 oz. can cannelloni beans, drained and rinsed'],
            'only punctuation' => ['*** '],
        ];
    }

    #[Test]
    #[DataProvider('blankInputCases')]
    public function it_returns_an_empty_name_for_genuinely_blank_input(string $input): void
    {
        $result = IngredientParser::parse($input);

        $this->assertSame('', $result->name);
        $this->assertNull($result->quantity);
        $this->assertNull($result->unit);
    }

    public static function blankInputCases(): array
    {
        return [
            'empty string' => [''],
            'only whitespace' => ['   '],
        ];
    }

    #[Test]
    public function combine_key_is_case_insensitive_on_name_and_unit(): void
    {
        $a = IngredientParser::parse('4 garlic cloves');
        $b = IngredientParser::parse('4 cloves Garlic');

        $this->assertSame($a->combineKey(), $b->combineKey());
    }
}
