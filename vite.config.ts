import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import figlets from "@figlets/lib1/vite";

// base "./" so the built site works from any path (GitHub Pages: /figlets-lab/)
export default defineConfig({ base: "./", plugins: [react(), figlets()] });
