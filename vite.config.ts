import { playwright } from "@vitest/browser-playwright";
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
      {
        extends: true,
        test: {
          name: "components",
          include: ["src/**/*.test.ts"],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [
              { browser: "chromium" },
              { browser: "firefox" },
              { browser: "webkit" },
            ],
          },
        },
      },
    ],
  },
});
