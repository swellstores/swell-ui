import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("../", import.meta.url));

interface Declaration {
  tagName?: string;
  attributes?: { name: string }[];
  events?: { name: string }[];
  slots?: { name: string }[];
  members?: {
    name: string;
    static?: boolean;
    privacy?: string;
    inheritedFrom?: unknown;
  }[];
}

let declarations: Declaration[] = [];

beforeAll(() => {
  execFileSync(
    "npx",
    ["cem", "analyze", "--config", "custom-elements-manifest.config.js"],
    { cwd: root, stdio: "pipe" },
  );
  const manifest = JSON.parse(
    readFileSync(`${root}custom-elements.json`, "utf8"),
  ) as {
    modules: { declarations?: Declaration[] }[];
  };
  declarations = manifest.modules.flatMap(
    (module) => module.declarations ?? [],
  );
}, 60_000);

const element = (tag: string) =>
  declarations.find((declaration) => declaration.tagName === tag);
const names = (list?: { name: string }[]) =>
  (list ?? []).map((item) => item.name);

describe("custom-elements.json", () => {
  it("lists no member that a class sets on an element inside it", () => {
    const members = declarations.flatMap((declaration) =>
      names(declaration.members),
    );
    expect(members).not.toContain("innerHTML");
    expect(members).not.toContain("className");
  });

  it("holds only the public API of the elements", () => {
    expect(declarations.every((declaration) => declaration.tagName)).toBe(true);
    expect(
      declarations.flatMap((declaration) =>
        (declaration.members ?? []).filter(
          (member) =>
            member.static ||
            member.privacy ||
            member.inheritedFrom ||
            member.name.startsWith("#") ||
            member.name.endsWith("Callback"),
        ),
      ),
    ).toEqual([]);
    expect(names(element("swell-input")?.members)).toEqual(
      expect.arrayContaining(["value", "focus"]),
    );
  });

  it("lists every attribute of swell-input and its events", () => {
    expect(names(element("swell-input")?.attributes)).toEqual(
      expect.arrayContaining([
        "label",
        "hint",
        "error",
        "invalid",
        "value",
        "type",
        "appearance",
        "size",
        "disabled",
        "readonly",
        "required",
        "name",
        "placeholder",
        "autocomplete",
        "inputmode",
        "minlength",
        "maxlength",
        "pattern",
        "min",
        "max",
        "step",
      ]),
    );
    expect(names(element("swell-input")?.events)).toEqual(
      expect.arrayContaining(["input", "change"]),
    );
  });

  it("lists the attributes and properties of swell-textarea, and the properties of swell-input", () => {
    expect(names(element("swell-textarea")?.attributes)).toEqual(
      expect.arrayContaining([
        "label",
        "hint",
        "error",
        "invalid",
        "value",
        "appearance",
        "disabled",
        "readonly",
        "required",
        "name",
        "placeholder",
        "autocomplete",
        "minlength",
        "maxlength",
        "rows",
      ]),
    );
    for (const tag of ["swell-input", "swell-textarea"])
      expect(names(element(tag)?.members)).toEqual(
        expect.arrayContaining([
          "value",
          "disabled",
          "required",
          "readOnly",
          "invalid",
          "name",
          "focus",
        ]),
      );
  });

  it("lists every attribute of swell-checkbox and its event", () => {
    expect(names(element("swell-checkbox")?.attributes)).toEqual(
      expect.arrayContaining([
        "label",
        "hint",
        "error",
        "invalid",
        "checked",
        "value",
        "disabled",
        "required",
        "name",
      ]),
    );
    expect(names(element("swell-checkbox")?.events)).toEqual(
      expect.arrayContaining(["change"]),
    );
  });

  it("lists the attributes, the files and the events of swell-file", () => {
    expect(names(element("swell-file")?.attributes)).toEqual(
      expect.arrayContaining([
        "label",
        "hint",
        "error",
        "invalid",
        "name",
        "accept",
        "multiple",
        "required",
        "disabled",
        "size",
        "choose-label",
        "drop-label",
        "remove-label",
        "refused-label",
      ]),
    );
    expect(names(element("swell-file")?.members)).toEqual(
      expect.arrayContaining(["files", "multiple", "disabled", "focus"]),
    );
    expect(names(element("swell-file")?.events)).toEqual(["input", "change"]);
  });

  it("lists the attributes, slots and events of swell-radio and swell-radio-option", () => {
    expect(names(element("swell-radio")?.attributes)).toEqual(
      expect.arrayContaining([
        "label",
        "hint",
        "error",
        "invalid",
        "name",
        "value",
        "required",
        "disabled",
        "appearance",
      ]),
    );
    expect(names(element("swell-radio")?.events)).toEqual(
      expect.arrayContaining(["input", "change"]),
    );
    expect(names(element("swell-radio-option")?.attributes)).toEqual(
      expect.arrayContaining(["value", "hint", "disabled"]),
    );
    expect(names(element("swell-radio-option")?.slots)).toEqual(
      expect.arrayContaining(["", "start", "end", "details"]),
    );
  });

  it("lists the attributes, slots and events of swell-select and swell-select-option", () => {
    expect(names(element("swell-select")?.attributes)).toEqual(
      expect.arrayContaining([
        "label",
        "hint",
        "error",
        "invalid",
        "name",
        "value",
        "placeholder",
        "required",
        "disabled",
        "appearance",
        "size",
      ]),
    );
    expect(names(element("swell-select")?.events)).toEqual(
      expect.arrayContaining(["input", "change"]),
    );
    expect(names(element("swell-select-option")?.attributes)).toEqual(
      expect.arrayContaining(["value", "hint", "disabled"]),
    );
    expect(names(element("swell-select-option")?.slots)).toEqual(
      expect.arrayContaining(["", "start"]),
    );
  });
});
