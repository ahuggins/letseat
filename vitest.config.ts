import { defineConfig } from "vitest/config";

export default defineConfig({
    resolve: {
        alias: {
            "@": "/resources/js",
        },
    },
    test: {
        environment: "node",
        setupFiles: ["./vitest.setup.ts"],
        include: ["resources/js/**/*.test.ts", "resources/js/**/*.test.tsx"],
    },
});
