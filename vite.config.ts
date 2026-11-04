import vike from "vike/plugin";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
    plugins: [vike(), react(), tailwindcss()],
    ssr: {
        // Externalize 'pg' and its transitive dependencies for SSR.
        external: ['pg'],
    },
});
