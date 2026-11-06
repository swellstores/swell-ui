import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import pkg from "./package.json" with { type: "json" };
import { swellTokens } from "./scripts/tokens/vite-plugin.ts";

/** The oldest browsers with `:state()` and `light-dark()`. */
const BROWSERS = ["chrome125", "firefox126", "safari17.5"];

export default defineConfig({
  plugins: [swellTokens()],
  define: { __SWELL_UI_VERSION__: JSON.stringify(pkg.version) },
  build: {
    target: BROWSERS,
    cssTarget: BROWSERS,
    lib: {
      entry: "src/components/core/index.ts",
      name: "SwellUI",
      formats: ["iife"],
      fileName: () => "ui.js",
    },
  },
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
      {
        extends: true,
        plugins: [storybookTest({ configDir: ".storybook" })],
        test: {
          name: "storybook",
          setupFiles: [".storybook/vitest.setup.ts"],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
  },
});
