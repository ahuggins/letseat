import decodeHtmlEntities from "@/utils/decodeHtmlEntities";

export default function RecipeNotes({ recipe }: any) {
    const notes = Array.isArray(recipe?.notes) ? recipe.notes : [];

    if (notes.length === 0) {
        return null;
    }

    return (
        <div
            className="overflow-hidden rounded-2xl bg-white py-6 pr-6"
            data-testid="recipe-notes-section"
        >
            <h2 className="mb-2 font-serif text-2xl font-semibold text-zinc-900">
                Recipe Notes
            </h2>
            <ul
                className="list-disc space-y-2 pl-5 text-zinc-700 marker:text-red-500"
                data-testid="recipe-notes-list"
            >
                {notes.map((note: any, index: number) => (
                    <li
                        key={index}
                        className="leading-7"
                        data-testid={`recipe-notes-item-${index}`}
                    >
                        {decodeHtmlEntities(String(note))}
                    </li>
                ))}
            </ul>
        </div>
    );
}
