import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: path.resolve(rootDir, "static-entry"),
  publicDir: path.resolve(rootDir, "public"),
  plugins: [react()],
  build: {
    outDir: path.resolve(rootDir, "out"),
    emptyOutDir: true,
  },
});
