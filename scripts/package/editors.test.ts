import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  tokenProperties,
  inGlobalScope,
  withoutAugmentations,
  withoutDomImports,
  withoutRepeatedProps,
} from "./editors.ts";

describe("the generated framework types", () => {
  it("import DOM types from the DOM, not from a component", () => {
    expect(
      withoutDomImports(
        'import type { SwellPopover, ToggleEvent } from "../types/popover.js";\nimport type { ToggleEvent } from "../types/disclosure.js";\ntype A = 1;\n',
      ),
    ).toBe(
      'import type { SwellPopover } from "../types/popover.js";\ntype A = 1;\n',
    );
  });

  it("keep the JSX types and leave each framework's augmentation to its own file", () => {
    expect(
      withoutAugmentations(
        'export type CustomElements = {};\n\ndeclare module "react" {\n  namespace JSX {}\n}\n\ndeclare global {}\n',
      ),
    ).toBe("export type CustomElements = {};\n\n");
    expect(withoutAugmentations("export type A = {};\n")).toBe(
      "export type A = {};\n",
    );
  });
});

describe("withoutRepeatedProps", () => {
  it("keeps the first declaration of a prop in each type, with its comment", () => {
    expect(
      withoutRepeatedProps(
        [
          "export type AProps = {",
          "  /** As an attribute. */",
          '  type?: "submit" | "reset";',
          "  /** As a property. */",
          "  type?: ButtonType;",
          "};",
          "export type BProps = {",
          "  type?: string;",
          "};",
        ].join("\n"),
      ),
    ).toBe(
      [
        "export type AProps = {",
        "  /** As an attribute. */",
        '  type?: "submit" | "reset";',
        "};",
        "export type BProps = {",
        "  type?: string;",
        "};",
      ].join("\n"),
    );
  });
});

describe("inGlobalScope", () => {
  it("moves Svelte's element types into the global scope", () => {
    expect(
      inGlobalScope(
        "export type A = {};\n\ndeclare namespace svelteHTML {\n  interface IntrinsicElements extends CustomElements {}\n}\n",
      ),
    ).toBe(
      "export type A = {};\n\ndeclare global {\n  namespace svelteHTML {\n    interface IntrinsicElements extends CustomElements {}\n  }\n}\n",
    );
  });
});

describe("tokenProperties", () => {
  it("names every token's CSS variable with its description", () => {
    const properties = tokenProperties(
      fileURLToPath(new URL("../../", import.meta.url)),
    );
    expect(properties).toContainEqual({
      name: "--swell-color-accent",
      description: expect.stringContaining("brand"),
    });
    expect(properties.every((property) => property.description)).toBe(true);
  });
});
