import { defineConfig } from "vite";
import { devtools } from "@tanstack/devtools-vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  // ---- PLUGINS ---------------------------------------------------------
  plugins: [
    devtools(),
    tanstackRouter({
      target: "react",
      autoCodeSplitting: true,
    }),
    viteReact(),
    tailwindcss(),
  ],

  // ---- RESOLVING ------------------------------------------------------
  resolve: {
    alias: {
      // From the project root – `@` → `<root>/src`
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },

  // ---- BUILD OPTIONS --------------------------------------------------
  build: {
    // One folder *above* the Vite config (the project root)
    outDir: "../dist/client",
    // If you want the client‑side assets to be served from `/client/*`
    // (not usually needed unless you host them on a different sub‑path)
    // base: '/client',
  },
});
