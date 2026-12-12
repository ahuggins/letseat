<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('new_recipes', function (Blueprint $table) {
            $table->longText('ingredient_groups')->nullable()->default(null);
            $table->longText('notes')->nullable()->default(null);
            $table->string('scraper_version')->nullable()->default(null);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('new_recipes', function (Blueprint $table) {
            $table->dropColumn(['ingredient_groups', 'notes', 'scraper_version']);
        });
    }
};
