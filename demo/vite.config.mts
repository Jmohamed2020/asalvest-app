import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");

/**
 * Builds the zero-config demo into one self-contained file: public/demo/index.html.
 * It reuses the real app's screens (views/, components/) and formulas (lib/calc.ts);
 * only the data source and page routing are swapped for browser-only versions.
 */
export default defineConfig({
  root: import.meta.dirname,
  base: "./",
  plugins: [react(), tailwindcss(), viteSingleFile()],
  resolve: {
    alias: [
      { find: /^next\/link$/, replacement: path.join(import.meta.dirname, "shims/next-link.tsx") },
      { find: /^next\/navigation$/, replacement: path.join(import.meta.dirname, "shims/next-navigation.ts") },
      { find: /^@\//, replacement: root + "/" },
    ],
  },
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: { outDir: path.join(root, "public/demo"), emptyOutDir: true, chunkSizeWarningLimit: 4000 },
  logLevel: "warn",
});
