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
            ->select(['id', 'category', 'cuisine'])
            ->chunkById(200, function ($recipes) {
                foreach ($recipes as $recipe) {
                    // Re-assigning runs the model's title-case mutators.
                    $recipe->category = $recipe->category;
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
        // Title-casing is not reversible.
    }
};
