<?php

namespace App\Actions;

use App\Models\NewRecipe;
use Illuminate\Support\Str;
use Spatie\QueueableAction\QueueableAction;

class GetNewRecipe
{
    use QueueableAction;

    public function preview(string $url): array
    {
        $data = (new GetRecipeDataFromURL($url))->execute();
        $normalized = (new NormalizeRecipeData)->normalize($data, $url);

        $previewRecipe = new NewRecipe([
            'content' => $normalized['content'],
        ]);

        return [
            'name' => html_entity_decode((string) $normalized['name'], ENT_QUOTES | ENT_HTML5, 'UTF-8'),
            'site_domain' => $normalized['site_domain'],
            'site_name' => $normalized['site_name'],
            'image' => $normalized['image'],
            'category' => $normalized['category'],
            'cuisine' => $normalized['cuisine'],
            'ingredient_count' => count($normalized['ingredients']),
            'cook_time' => $previewRecipe->planningCookTimeLabel(),
        ];
    }

    public function execute(string $url, int|string $userId, bool $refresh = false): NewRecipe
    {
        $data = (new GetRecipeDataFromURL($url))->execute();
        $normalized = (new NormalizeRecipeData)->normalize($data, $url);

        $lookup = [
            'user_id' => (int) $userId,
            'url' => $data['url'],
        ];

        $attributes = [
            'name' => $normalized['name'],
            'site_domain' => $normalized['site_domain'],
            'site_name' => $normalized['site_name'],
            'site_link' => $normalized['site_link'],
            'description' => $normalized['description'],
            'content' => $normalized['content'],
            'image' => $normalized['image'],
            'ingredients' => $normalized['ingredients'],
            'directions' => $normalized['directions'],
            'nutrition' => $normalized['nutrition'],
            'category' => $normalized['category'],
            'cuisine' => $normalized['cuisine'],
            'ingredient_groups' => $normalized['ingredient_groups'],
            'notes' => $normalized['notes'],
            'scraper_version' => $normalized['scraper_version'],
            'raw_data' => $normalized['raw_data'],
        ];

        if ($refresh) {
            $existing = NewRecipe::query()->where($lookup)->first();

            if ($existing) {
                $attributes['slug'] = $existing->slug ?: Str::slug($normalized['name']);
                $existing->fill($attributes);
                $existing->save();

                return $existing->fresh();
            }
        }

        return NewRecipe::firstOrCreate(
            $lookup,
            array_merge($attributes, ['slug' => $normalized['name']])
        );
    }
}
