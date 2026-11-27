import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/{unit,integration,security}/**/*.test.ts"],
    passWithNoTests: true,
    testTimeout: 15000
  },
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)), "server-only": fileURLToPath(new URL("./tests/fixtures/server-only.ts", import.meta.url)) } }
});
