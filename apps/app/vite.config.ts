import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  optimizeDeps: { exclude: ["@sqlite.org/sqlite-wasm"] },
  // SQLite resolves its binary by name relative to the production worker.
  worker: {
    format: "es",
    rollupOptions: {
      output: {
        assetFileNames: (asset) =>
          asset.names.includes("sqlite3.wasm") ? "assets/sqlite3.wasm" : "assets/[name]-[hash][extname]",
      },
    },
  },
});
