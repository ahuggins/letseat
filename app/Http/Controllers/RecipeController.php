<?php

namespace App\Http\Controllers;

use App\Actions\GetNewRecipe;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;
use Throwable;

class RecipeController extends Controller
{
    public function create()
    {
        return view('recipe.create');
    }

    public function store(Request $request, GetNewRecipe $action)
    {
        $validated = $request->validate([
            'url' => ['required', 'url', 'max:2000'],
        ]);

        try {
            $recipe = $action->execute((string) $validated['url'], $request->user()->id, true);
        } catch (Throwable $exception) {
            throw ValidationException::withMessages([
                'url' => $exception->getMessage() ?: 'Unable to import this recipe URL right now.',
            ]);
        }

        return redirect()->route('add-recipe', [
            'imported_recipe_id' => $recipe->id,
        ]);

    }

    public function preview(Request $request)
    {
        $validated = $request->validate([
            'url' => ['required', 'url', 'max:2000'],
        ]);

        try {
            $preview = (new GetNewRecipe)->preview((string) $validated['url']);

            return response()->json([
                'preview' => $preview,
            ]);
        } catch (Throwable $exception) {
            $message = $exception->getMessage() ?: 'We could not preview that URL right now.';

            return response()->json([
                'message' => $message,
            ], 422);
        }
    }

    public function storeManual(Request $request, GetNewRecipe $action)
    {
        // raw_input can be a full pasted HTML page (hundreds of KB). Never
        // let it get flashed back as "old input" on failure: with a
        // cookie-based session driver that serializes into the Set-Cookie
        // response header and can exceed the upstream proxy's header
        // buffer, breaking the page entirely (502 "header too big").
        $validator = Validator::make($request->all(), [
            'url' => ['required', 'url', 'max:2000'],
            'raw_input' => ['required', 'string', 'max:2000000'],
        ]);

        if ($validator->fails()) {
            return back()
                ->withInput($request->except('raw_input'))
                ->withErrors($validator);
        }

        $validated = $validator->validated();

        try {
            $recipe = $action->executeFromManualInput(
                (string) $validated['url'],
                (string) $validated['raw_input'],
                $request->user()->id,
                true,
            );
        } catch (Throwable $exception) {
            return back()
                ->withInput($request->except('raw_input'))
                ->withErrors([
                    'raw_input' => $exception->getMessage() ?: 'Unable to import this recipe data right now.',
                ]);
        }

        return redirect()->route('add-recipe', [
            'imported_recipe_id' => $recipe->id,
        ]);
    }

    public function previewManual(Request $request)
    {
        $validated = $request->validate([
            'url' => ['required', 'url', 'max:2000'],
            'raw_input' => ['required', 'string', 'max:2000000'],
        ]);

        try {
            $preview = (new GetNewRecipe)->previewFromManualInput(
                (string) $validated['url'],
                (string) $validated['raw_input'],
            );

            return response()->json([
                'preview' => $preview,
            ]);
        } catch (Throwable $exception) {
            $message = $exception->getMessage() ?: 'We could not preview that data right now.';

            return response()->json([
                'message' => $message,
            ], 422);
        }
    }
}
