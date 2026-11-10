import { existsSync, readdirSync } from "node:fs";
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import pkg from "./package.json" with { type: "json" };
import { swellTokens } from "./scripts/tokens/vite-plugin.ts";

/** One entry per module, from `src/components/<module>/index.ts`: `core` is the package's main entry, `index.js`; every other module is `<module>.js`. */
const MODULES = Object.fromEntries(
  readdirSync("src/components", { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() &&
        existsSync(`src/components/${entry.name}/index.ts`),
    )
    .map(({ name }) => [
      name === "core" ? "index" : name,
      `src/components/${name}/index.ts`,
    ]),
);

/** The oldest browsers with `:state()` and `light-dark()`; README.md → Browser support. */
const BROWSERS = ["chrome125", "firefox126", "safari17.5"];

export default defineConfig({
  plugins: [swellTokens()],
  define: { __SWELL_UI_VERSION__: JSON.stringify(pkg.version) },
  build: {
    target: BROWSERS,
    cssTarget: BROWSERS,
    // ES modules only: the code modules share goes into chunks, so a module never carries a second copy of the runtime or core.
    lib: {
      entry: { ...MODULES, "react/create": "src/react/create.ts" },
      formats: ["es"],
      fileName: (_, name) => `${name}.js`,
    },
    rolldownOptions: {
      external: ["react"],
      output: { chunkFileNames: "chunks/[name]-[hash].js" },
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
