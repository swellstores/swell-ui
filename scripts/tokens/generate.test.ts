import { describe, expect, it } from "vitest";
import { loadContract, type ReadJson } from "./contract.ts";
import { configPath, generateRuntimeModule } from "./generate.ts";

const token = (type: string, value: unknown) => ({
  $type: type,
  $value: value,
  $description: "A token.",
});
const ext = (data: object) => ({ $extensions: { "is.swell.ui": data } });
const white = { colorSpace: "srgb", components: [1, 1, 1], hex: "#ffffff" };

const FILES: Record<string, unknown> = {
  "resolver.json": {
    sets: {
      global: { sources: [{ $ref: "tokens/field.json" }] },
      components: {
        sources: [{ $ref: "src/components/core/button/tokens.json" }],
      },
    },
  },
  "tokens/field.json": {
    field: {
      ...ext({ states: ["hover"] }),
      color: { border: token("color", white) },
      hover: { color: { border: token("color", white) } },
    },
  },
  "src/components/core/button/tokens.json": {
    button: {
      ...ext({ attributes: { size: ["small"] }, variants: true }),
      color: { background: token("color", "{field.color.border}") },
      small: {
        color: { background: token("color", "{field.color.border}") },
      },
    },
  },
};

const read: ReadJson = (file) => structuredClone(FILES[file]);
const contract = loadContract("/repo", read);

describe("configPath", () => {
  it.each([
    ["field.color.border", ["field", "color", "border"]],
    ["field.hover.color.border", ["field", "hover", "color", "border"]],
    [
      "button.small.color.background",
      ["components", "button", "small", "color", "background"],
    ],
  ])("%s → %j", (name, path) => {
    expect(configPath(contract, name)).toEqual(path);
  });
});

describe("generateRuntimeModule", () => {
  const module = generateRuntimeModule(contract);

  it("types a state at its name", () => {
    expect(module).toMatch(/field\?: \{[^]*\n\s*hover\?: \{/);
    expect(module).not.toMatch(/state\?: \{/);
  });

  it("lists the components that take variants, with each role they draw and the chain of their own token", () => {
    expect(module).toContain(
      'export const VARIANT_COLORS: Readonly<Record<string, Readonly<Record<string, string>>>> = {\n  "button": {\n    "background": "var(--swell-button-color-background, var(--swell-field-color-border))"\n  }\n};',
    );
  });

  it("lets a host add its own variants to the palette", () => {
    expect(module).toMatch(
      /color\?: \{\n\s*\[variant: string\]: Color \| Variant \| undefined;/,
    );
  });

  it("lists the states of each group", () => {
    expect(module).toContain('"field": [\n    "hover"\n  ]');
  });
});
