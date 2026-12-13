import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");

/**
 * Builds the interactive sandbox into one self-contained file: public/demo/index.html.
 * It is the same app (ui/, lib/domain/) as the live site, with data kept in the
 * browser (localStorage) instead of Supabase.
 */
export default defineConfig({
  root: import.meta.dirname,
  base: "./",
  plugins: [react(), tailwindcss(), viteSingleFile()],
  resolve: {
    alias: [
      { find: /^@\//, replacement: root + "/" },
    ],
  },
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: { outDir: path.join(root, "public/demo"), emptyOutDir: true, chunkSizeWarningLimit: 4000 },
  logLevel: "warn",
});
