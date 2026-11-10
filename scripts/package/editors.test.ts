import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  tokenProperties,
  withoutAugmentations,
  withoutDomImports,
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
