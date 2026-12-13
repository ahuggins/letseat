<?php

namespace App\Http\Controllers;

use App\Models\NewRecipe;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AdminRecipeController extends Controller
{
    public function index(Request $request): Response
    {
        $query = trim((string) $request->query('q', ''));

        $recipesQuery = NewRecipe::query();

        if ($query !== '') {
            $recipesQuery->where(function ($builder) use ($query) {
                $builder
                    ->where('name', 'like', "%{$query}%")
                    ->orWhere('category', 'like', "%{$query}%")
                    ->orWhere('cuisine', 'like', "%{$query}%")
                    ->orWhere('tags', 'like', "%{$query}%");
            });
        }

        $recipes = $recipesQuery
            ->orderBy('created_at', 'desc')
            ->paginate(25)
            ->withQueryString()
            ->through(fn (NewRecipe $recipe) => [
                'id' => $recipe->id,
                'slug' => $recipe->slug,
                'name' => $recipe->name,
                'image' => $recipe->image,
                'categories' => $recipe->categoryList(),
                'cuisine' => $recipe->cuisine,
                'tags' => $recipe->tags ?? [],
                'effort' => $recipe->effort,
            ]);

        return Inertia::render('Admin/Recipes', [
            'recipes' => $recipes,
            'filters' => ['q' => $query],
            'effortLevels' => NewRecipe::EFFORT_LEVELS,
            'categoryOptions' => $this->allCategoryOptions(),
            'cuisineOptions' => $this->allCuisineOptions(),
        ]);
    }

    public function update(Request $request, NewRecipe $recipe): RedirectResponse
    {
        $validated = $request->validate([
            'categories' => ['array'],
            'categories.*' => ['string', 'max:255'],
            'cuisine' => ['nullable', 'string', 'max:255'],
            'tags' => ['array'],
            'tags.*' => ['string', 'max:255'],
            'effort' => ['nullable', Rule::in(NewRecipe::EFFORT_LEVELS)],
        ]);

        $categories = array_values(array_filter(array_map('trim', $validated['categories'] ?? [])));
        $tags = array_values(array_filter(array_map('trim', $validated['tags'] ?? [])));

        $recipe->update([
            'categories' => $categories,
            'category' => implode(', ', $categories),
            'cuisine' => $validated['cuisine'] ?? null,
            'tags' => $tags,
            'effort' => $validated['effort'] ?? null,
        ]);

        return back(303);
    }

    /**
     * @return array<int, string>
     */
    private function allCategoryOptions(): array
    {
        return NewRecipe::query()
            ->get(['id', 'category', 'categories'])
            ->flatMap(fn (NewRecipe $recipe) => $recipe->categoryList())
            ->filter()
            ->unique()
            ->sort()
            ->values()
            ->all();
    }

    /**
     * @return array<int, string>
     */
    private function allCuisineOptions(): array
    {
        return NewRecipe::query()
            ->pluck('cuisine')
            ->filter()
            ->unique()
            ->sort()
            ->values()
            ->all();
    }
}
