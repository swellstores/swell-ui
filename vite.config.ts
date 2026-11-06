import { defineConfig } from "vitest/config";
import { swellTokens } from "./scripts/tokens/vite-plugin.ts";

export default defineConfig({
  plugins: [swellTokens()],
  test: {
    projects: [
      {
        test: {
          name: "scripts",
          include: ["scripts/**/*.test.ts"],
          environment: "node",
        },
      },
    ],
  },
});
