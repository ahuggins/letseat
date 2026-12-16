import { useState } from "react";
import Nutrition from "@/Components/Recipe/Nutrition";
import {
    scaleAmount,
    scaleIngredientText,
} from "@/utils/scaleIngredient";

function scaleNotes(
    notes: string | null | undefined,
    multiplier: number,
): string | null | undefined {
    if (!notes) {
        return notes;
    }

    return scaleIngredientText(notes, multiplier);
}

const MULTIPLIERS = [1, 2, 3] as const;

function buildGroupItemText(item: any): string {
    return [item?.amount, item?.unit, item?.name]
        .filter((part) => part !== null && part !== undefined && part !== "")
        .join(" ");
}

function MultiplierToggle({
    multiplier,
    onChange,
}: {
    multiplier: number;
    onChange: (multiplier: number) => void;
}) {
    return (
        <div
            className="mb-4 inline-flex rounded-full border border-red-200 bg-zinc-50 p-1"
            role="group"
            aria-label="Scale ingredient quantities"
            data-testid="recipe-ingredient-multiplier"
        >
            {MULTIPLIERS.map((option) => (
                <button
                    key={option}
                    type="button"
                    aria-pressed={multiplier === option}
                    onClick={() => onChange(option)}
                    data-testid={`recipe-ingredient-multiplier-${option}x`}
                    className={
                        "rounded-full px-4 py-1.5 text-sm font-semibold transition-colors " +
                        (multiplier === option
                            ? "bg-red-600 text-white shadow-sm"
                            : "text-zinc-600 hover:text-red-700")
                    }
                >
                    {option}x
                </button>
            ))}
        </div>
    );
}

function GroupedIngredientsList({
    groups,
    isIngredientInPantry,
    multiplier,
}: {
    groups: any[];
    isIngredientInPantry: (ingredient: string) => boolean;
    multiplier: number;
}) {
    return (
        <div className="space-y-5" data-testid="recipe-ingredient-groups">
            {groups.map((group, groupIndex) => (
                <div
                    key={groupIndex}
                    data-testid={`recipe-ingredient-group-${groupIndex}`}
                >
                    {group?.group ? (
                        <h4 className="mb-2 text-sm font-semibold text-zinc-900">
                            {group.group}
                        </h4>
                    ) : null}
                    <ul className="space-y-2 text-zinc-700">
                        {(group?.items || []).map(
                            (item: any, itemIndex: number) => {
                                const matchText =
                                    item?.name || buildGroupItemText(item);
                                const isInPantry =
                                    isIngredientInPantry(matchText);
                                const scaledItem = {
                                    ...item,
                                    amount: scaleAmount(
                                        item?.amount,
                                        multiplier,
                                    ),
                                };
                                const scaledNotes = scaleNotes(
                                    item?.notes,
                                    multiplier,
                                );

                                return (
                                    <li
                                        key={itemIndex}
                                        className="flex items-start justify-between gap-3"
                                        data-testid={`recipe-ingredient-group-${groupIndex}-item-${itemIndex}`}
                                    >
                                        <div className="flex items-start gap-2">
                                            <span className="mt-2 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-red-500" />
                                            <span>
                                                {buildGroupItemText(
                                                    scaledItem,
                                                )}
                                                {scaledNotes
                                                    ? ` (${scaledNotes})`
                                                    : ""}
                                            </span>
                                        </div>
                                        {isInPantry ? (
                                            <span className="inline-flex flex-shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                                                In pantry
                                            </span>
                                        ) : null}
                                    </li>
                                );
                            },
                        )}
                    </ul>
                </div>
            ))}
        </div>
    );
}

export default function IngredientsNutritionTabs({
    ingredients,
    ingredientGroups,
    isIngredientInPantry,
    recipe,
    multiplier: multiplierProp,
    onMultiplierChange,
}: {
    ingredients: any[];
    ingredientGroups?: any[] | null;
    isIngredientInPantry: (ingredient: string) => boolean;
    recipe: any;
    multiplier?: number;
    onMultiplierChange?: (multiplier: number) => void;
}) {
    const [activeTab, setActiveTab] = useState<"ingredients" | "nutrition">(
        "ingredients",
    );
    const [internalMultiplier, setInternalMultiplier] = useState(1);
    const multiplier = multiplierProp ?? internalMultiplier;

    function handleMultiplierChange(next: number) {
        if (onMultiplierChange) {
            onMultiplierChange(next);
        } else {
            setInternalMultiplier(next);
        }
    }

    const hasGroups =
        Array.isArray(ingredientGroups) && ingredientGroups.length > 0;

    return (
        <div
            className="overflow-hidden rounded-2xl border border-red-200 bg-white shadow-sm"
            data-testid="recipe-ingredients-nutrition-section"
        >
            <div
                className="flex border-b border-red-100"
                role="tablist"
                aria-label="Ingredients and nutrition"
            >
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "ingredients"}
                    onClick={() => setActiveTab("ingredients")}
                    data-testid="recipe-tab-ingredients"
                    className={
                        "flex-1 px-5 py-4 text-sm font-semibold transition-colors " +
                        (activeTab === "ingredients"
                            ? "border-b-2 border-red-500 bg-red-50 text-red-700"
                            : "border-b-2 border-transparent bg-zinc-50 text-zinc-500 hover:text-zinc-700")
                    }
                >
                    Ingredients
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "nutrition"}
                    onClick={() => setActiveTab("nutrition")}
                    data-testid="recipe-tab-nutrition"
                    className={
                        "flex-1 px-5 py-4 text-sm font-semibold transition-colors " +
                        (activeTab === "nutrition"
                            ? "border-b-2 border-red-500 bg-red-50 text-red-700"
                            : "border-b-2 border-transparent bg-zinc-50 text-zinc-500 hover:text-zinc-700")
                    }
                >
                    Nutrition
                </button>
            </div>

            {activeTab === "ingredients" ? (
                <div className="p-5" data-testid="recipe-ingredients-section">
                    <MultiplierToggle
                        multiplier={multiplier}
                        onChange={handleMultiplierChange}
                    />
                    {hasGroups ? (
                        <GroupedIngredientsList
                            groups={ingredientGroups as any[]}
                            isIngredientInPantry={isIngredientInPantry}
                            multiplier={multiplier}
                        />
                    ) : ingredients.length > 0 ? (
                        <ul
                            className="space-y-2 text-zinc-700"
                            data-testid="recipe-ingredients-list"
                        >
                            {ingredients.map((item: any, index: any) => {
                                const ingredientText = String(item);
                                const isInPantry =
                                    isIngredientInPantry(ingredientText);
                                const scaledText = scaleIngredientText(
                                    ingredientText,
                                    multiplier,
                                );

                                return (
                                    <li
                                        key={index}
                                        className="flex items-start justify-between gap-3"
                                    >
                                        <div className="flex items-start gap-2">
                                            <span className="mt-2 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-red-500" />
                                            <span>{scaledText}</span>
                                        </div>
                                        {isInPantry ? (
                                            <span className="inline-flex flex-shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                                                In pantry
                                            </span>
                                        ) : null}
                                    </li>
                                );
                            })}
                        </ul>
                    ) : (
                        <p className="text-sm text-zinc-500">
                            Ingredients are not available for this recipe yet.
                        </p>
                    )}
                </div>
            ) : (
                <div data-testid="recipe-nutrition-section">
                    {recipe.nutrition ? (
                        <Nutrition recipe={recipe} />
                    ) : (
                        <p className="text-sm text-zinc-500">
                            Nutrition info unavailable.
                        </p>
                    )}
                </div>
            )}
        </div>
    );
}
