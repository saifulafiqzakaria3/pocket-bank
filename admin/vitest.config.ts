import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    // Same alias as tsconfig.json: "@/x" means "src/x".
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    // jsdom gives tests a fake browser DOM in Node.
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
  },
});
