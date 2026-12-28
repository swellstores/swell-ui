import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { playwright } from "@vitest/browser-playwright";
import type { Plugin } from "vite";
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

/** Every element's file, `<module>/<name>/<file>.ts` in `src/components/`, which defines `swell-<file>` (src/components/elements.ts). */
const ELEMENT_FILES = readdirSync("src/components", {
  recursive: true,
  encoding: "utf8",
})
  .map((file) => file.replaceAll("\\", "/"))
  .filter((file) => /^[^/]+\/[^/]+\/[^/.]+\.ts$/.test(file));

/** The query that turns an element's file into its eager entry. */
const ELEMENT = "?swell-ui-element";

/**
 * The eager entry of each element, `dist/elements/<file>.js` with its declaration: `@swell/swell-ui/elements/<file>`.
 * It re-exports the element's chunk, which keeps its content hash, so the loader and the eager entry share one copy of the element.
 */
function elementEntries(): Plugin {
  return {
    name: "swell-ui-element-entries",
    apply: "build",
    enforce: "pre",
    resolveId: (id) => (id.endsWith(ELEMENT) ? `\0${id}` : undefined),
    load: (id) =>
      id.startsWith("\0") && id.endsWith(ELEMENT)
        ? `export * from ${JSON.stringify(id.slice(1, -ELEMENT.length))};`
        : undefined,
    // `sideEffects` in package.json names the files in `dist/` only, so the build would drop an `import "../button/button.ts"`, which an element makes to define the elements in its shadow root.
    transform: (_, id) =>
      ELEMENT_FILES.some((file) => id.endsWith(`/src/components/${file}`))
        ? { moduleSideEffects: true }
        : undefined,
    generateBundle() {
      for (const file of ELEMENT_FILES)
        this.emitFile({
          type: "asset",
          fileName: `elements/${path.basename(file, ".ts")}.d.ts`,
          source: `export * from "../types/components/${file.replace(/\.ts$/, ".js")}";\n`,
        });
    },
  };
}

/** The oldest browsers with `:state()` and `light-dark()`; README.md → Browser support. */
const BROWSERS = ["chrome125", "firefox126", "safari17.5"];

export default defineConfig({
  plugins: [swellTokens(), elementEntries()],
  define: { __SWELL_UI_VERSION__: JSON.stringify(pkg.version) },
  build: {
    target: BROWSERS,
    cssTarget: BROWSERS,
    // ES modules only: the code modules share goes into chunks, so a module never carries a second copy of the runtime or core.
    // Each element is a chunk of its own, which the loader in `index.js` imports by its tag (src/components/elements.ts).
    lib: {
      entry: {
        ...MODULES,
        ...Object.fromEntries(
          ELEMENT_FILES.map((file) => [
            `elements/${path.basename(file, ".ts")}`,
            `src/components/${file}${ELEMENT}`,
          ]),
        ),
        "react/create": "src/react/create.ts",
      },
      formats: ["es"],
      fileName: (_, name) => `${name}.js`,
    },
    rolldownOptions: {
      external: ["react"],
      output: { chunkFileNames: "chunks/[name]-[hash].js" },
    },
  },
  test: {
    // On GitHub's small machines a test of an animation or a pause can miss its moment. A real fault fails every time.
    retry: process.env.CI ? 2 : 0,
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
