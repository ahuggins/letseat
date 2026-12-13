<?php

use App\Models\NewRecipe;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        NewRecipe::query()
            ->with([])
            ->select(['id', 'category', 'cuisine', 'categories'])
            ->chunkById(200, function ($recipes) {
                foreach ($recipes as $recipe) {
                    $categorySource = (is_array($recipe->categories) && $recipe->categories !== [])
                        ? $recipe->categories
                        : $recipe->category;

                    // Re-assigning runs the model's normalization mutators
                    // (entity decoding, comma/slash splitting, title-casing,
                    // deduping).
                    $recipe->categories = $categorySource;
                    $recipe->category = implode(', ', $recipe->categories);
                    $recipe->cuisine = $recipe->cuisine;

                    if ($recipe->isDirty()) {
                        $recipe->saveQuietly();
                    }
                }
            });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Normalization is not reversible.
    }
};
