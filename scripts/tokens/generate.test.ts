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
      ...ext({ attributes: { variant: ["secondary"] } }),
      color: { background: token("color", "{field.color.border}") },
      secondary: {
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
    [
      "field.hover.color.border",
      ["field", "state", "hover", "color", "border"],
    ],
    [
      "button.secondary.color.background",
      ["components", "button", "variant", "secondary", "color", "background"],
    ],
  ])("%s → %j", (name, path) => {
    expect(configPath(contract, name)).toEqual(path);
  });
});

describe("generateRuntimeModule", () => {
  const module = generateRuntimeModule(contract);

  it("types a state under the state key", () => {
    expect(module).toMatch(/field\?: \{[^]*state\?: \{\s*hover\?: \{/);
  });

  it("lists the states of each group", () => {
    expect(module).toContain('"field": [\n    "hover"\n  ]');
  });
});
