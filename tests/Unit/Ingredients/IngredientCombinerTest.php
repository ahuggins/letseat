<?php

namespace Tests\Unit\Ingredients;

use App\Support\Ingredients\IngredientCombiner;
use App\Support\Ingredients\IngredientParser;
use PHPUnit\Framework\Attributes\Test;
use Tests\TestCase;

class IngredientCombinerTest extends TestCase
{
    #[Test]
    public function it_combines_the_same_ingredient_and_unit(): void
    {
        $items = [
            IngredientParser::parse('3 cloves garlic'),
            IngredientParser::parse('5 cloves garlic'),
            IngredientParser::parse('2 cloves garlic'),
        ];

        $combined = IngredientCombiner::combine($items);

        $this->assertCount(1, $combined);
        $this->assertSame(10.0, $combined[0]->quantity);
        $this->assertSame('clove', $combined[0]->unit);
        $this->assertSame('garlic', $combined[0]->name);
    }

    #[Test]
    public function it_combines_across_word_order_variants(): void
    {
        // The original bug report: "4 garlic cloves" and "4 cloves garlic" must land
        // on the same combined line instead of showing up as two separate entries.
        $items = [
            IngredientParser::parse('4 garlic cloves'),
            IngredientParser::parse('4 cloves garlic'),
        ];

        $combined = IngredientCombiner::combine($items);

        $this->assertCount(1, $combined);
        $this->assertSame(8.0, $combined[0]->quantity);
    }

    #[Test]
    public function it_does_not_combine_different_units_without_conversion(): void
    {
        $items = [
            IngredientParser::parse('1 cup milk'),
            IngredientParser::parse('250 ml milk'),
        ];

        $combined = IngredientCombiner::combine($items);

        $this->assertCount(2, $combined);
    }

    #[Test]
    public function it_does_not_combine_different_ingredients(): void
    {
        $items = [
            IngredientParser::parse('1 teaspoon garlic powder'),
            IngredientParser::parse('4 garlic cloves'),
        ];

        $combined = IngredientCombiner::combine($items);

        $this->assertCount(2, $combined);
    }

    #[Test]
    public function it_sums_min_and_max_quantities_for_ranges(): void
    {
        $items = [
            IngredientParser::parse('3-4 Tbsp vegan BBQ sauce'),
            IngredientParser::parse('2-3 Tbsp vegan BBQ sauce'),
        ];

        $combined = IngredientCombiner::combine($items);

        $this->assertCount(1, $combined);
        $this->assertSame(5.0, $combined[0]->minQuantity);
        $this->assertSame(7.0, $combined[0]->maxQuantity);
    }

    #[Test]
    public function it_leaves_a_single_ingredient_unchanged(): void
    {
        $items = [IngredientParser::parse('1 bay leaf')];

        $combined = IngredientCombiner::combine($items);

        $this->assertCount(1, $combined);
        $this->assertSame(1.0, $combined[0]->quantity);
        $this->assertSame('bay leaf', $combined[0]->name);
    }
}
