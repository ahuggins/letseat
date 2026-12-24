import decodeHtmlEntities from "@/utils/decodeHtmlEntities";
import { scaleRecipeText } from "@/utils/scaleIngredient";
import { splitStepIngredients } from "@/utils/splitStepIngredients";

export default function Directions({ recipe, multiplier = 1 }: any) {
    const directions = recipe?.directions || {};

    function renderText(text: any): string {
        return scaleRecipeText(decodeHtmlEntities(text), multiplier);
    }

    function StepText({ text }: { text: any }) {
        return (
            <>
                {splitStepIngredients(renderText(text)).map((segment, i) =>
                    segment.type === "text" ? (
                        <span key={i} className="block">
                            {segment.text}
                        </span>
                    ) : (
                        <span key={i} className="block">
                            {segment.lead && (
                                <span className="block">{segment.lead}</span>
                            )}
                            <ul
                                className="mt-1 list-disc space-y-1 pl-5 marker:text-red-500"
                                data-testid="directions-ingredients"
                            >
                                {segment.items.map((item, j) => (
                                    <li key={j}>{item}</li>
                                ))}
                            </ul>
                        </span>
                    )
                )}
            </>
        );
    }

    const isStepKey = (key: string) => !isNaN(parseInt(key));
    const flatKeys = Object.keys(directions).filter(isStepKey);

    return (
        <div data-testid="directions-content">
            {flatKeys.length > 0 && (
                <ol
                    className="list-decimal space-y-3 py-3 pl-6 text-zinc-700 marker:font-semibold marker:text-red-500"
                    data-testid="directions-steps"
                >
                    {flatKeys.map((key) => (
                        <li
                            key={key}
                            className="pl-1 leading-7"
                            data-testid={`directions-step-${key}`}
                        >
                            <StepText text={directions[key]} />
                        </li>
                    ))}
                </ol>
            )}
            {Object.keys(directions).map((key) => {
                if (isStepKey(key)) {
                    return null;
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
                                            <StepText text={d} />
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
