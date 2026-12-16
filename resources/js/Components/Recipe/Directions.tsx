import decodeHtmlEntities from "@/utils/decodeHtmlEntities";
import { scaleRecipeText } from "@/utils/scaleIngredient";

export default function Directions({ recipe, multiplier = 1 }: any) {
    const directions = recipe?.directions || {};

    function renderText(text: any): string {
        return scaleRecipeText(decodeHtmlEntities(text), multiplier);
    }

    return (
        <div data-testid="directions-content">
            {Object.keys(directions).map((key) => {
                if (!isNaN(parseInt(key))) {
                    return (
                        <p
                            key={key}
                            className="py-3 leading-7 text-zinc-700"
                            data-testid={`directions-step-${key}`}
                        >
                            {renderText(directions[key])}
                        </p>
                    );
                }

                return (
                    <div
                        key={key}
                        className="py-2"
                        data-testid={`directions-section-${key}`}
                    >
                        <h3 className="font-serif text-xl font-semibold text-zinc-900">
                            {decodeHtmlEntities(key)}
                        </h3>
                        {Array.isArray(directions[key]) ? (
                            <ol
                                className="mt-2 list-decimal space-y-2 pl-5 text-zinc-700 marker:text-red-500"
                                data-testid={`directions-list-${key}`}
                            >
                                {directions[key]?.map((d: any, index: any) => {
                                    return (
                                        <li
                                            key={`${key}-${index}`}
                                            className="leading-7"
                                            data-testid={`directions-list-item-${key}-${index}`}
                                        >
                                            {renderText(d)}
                                        </li>
                                    );
                                })}
                            </ol>
                        ) : (
                            <p
                                className="mt-2 leading-7 text-zinc-700"
                                data-testid={`directions-text-${key}`}
                            >
                                {renderText(directions[key])}
                            </p>
                        )}
                    </div>
                );
            })}
        </div>
    );
}
