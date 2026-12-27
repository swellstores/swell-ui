import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import pkg from "../../package.json" with { type: "json" };
import {
  PREACT_TYPES,
  tokenProperties,
  inGlobalScope,
  withoutAugmentations,
  withoutDomImports,
  withoutRepeatedProps,
  withPropertyTypes,
  withReachableTypes,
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

  it("reach a type a component's module declares through the component's class", () => {
    const members = (text: string) => ({
      modules: [
        {
          path: "src/components/core/table/table.ts",
          declarations: [
            {
              name: "SwellTable",
              members: [{ kind: "field", name: "rows", type: { text } }],
            },
          ],
        },
      ],
    });
    expect(withReachableTypes(members("TableRow[]"))).toEqual(
      members(
        'import("../types/components/core/table/table.js").SwellTable["rows"]',
      ),
    );
    expect(withReachableTypes(members("string"))).toEqual(members("string"));
  });

  it("give an attribute the type of its property where that takes more than text", () => {
    const text = (text: string) => ({ type: { text } });
    const manifest = (
      ...attributes: { name: string; type: { text: string } }[]
    ) => ({
      modules: [
        {
          path: "board.ts",
          declarations: [
            {
              name: "SwellBoard",
              attributes,
              members: [
                { kind: "field", name: "column", ...text("string | Read") },
                { kind: "field", name: "size", ...text("Size") },
              ],
            },
          ],
        },
      ],
    });
    const size = { name: "size", ...text('"small" | "medium"') };
    const label = { name: "item-label", ...text("string") };
    expect(
      withPropertyTypes(
        manifest({ name: "column", ...text("string") }, size, label),
      ),
    ).toEqual(
      manifest(
        {
          name: "column",
          fieldName: "column",
          ...text("string | Read"),
        } as never,
        size,
        label,
      ),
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

  // A host that links the kit by path makes TypeScript resolve the modules of these files from the kit's own folder.
  it("ask hosts for each framework as an optional peer, and leave its copy to the host", () => {
    const peers: Record<string, string | undefined> = pkg.peerDependencies;
    const meta: Record<string, { optional?: boolean } | undefined> =
      pkg.peerDependenciesMeta;
    const dev: Record<string, string | undefined> = pkg.devDependencies;
    for (const framework of ["preact", "solid-js", "vue"]) {
      expect(peers[framework], framework).toBeDefined();
      expect(meta[framework], framework).toEqual({ optional: true });
      // A second copy in the kit takes the augmentation, and the host's own copy never gets it.
      expect(dev[framework], framework).toBeUndefined();
    }
  });

  it("add Preact's elements to its global namespace, which needs no module resolved from the kit", () => {
    expect(PREACT_TYPES).toContain("declare global {\n  namespace preact {");
    expect(PREACT_TYPES).not.toContain("declare module");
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
