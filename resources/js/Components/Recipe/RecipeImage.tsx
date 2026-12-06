import { useState } from "react";
import ApplicationLogo from "@/Components/ApplicationLogo";

export default function RecipeImage({
    image,
    name,
}: {
    image: any;
    name: string;
}) {
    const [failed, setFailed] = useState(false);

    if (image && !failed) {
        return (
            <img
                src={image}
                alt={name}
                className="w-full h-full object-cover"
                onError={() => setFailed(true)}
            />
        );
    }

    return <ApplicationLogo color="red" size="w-full" />;
}
