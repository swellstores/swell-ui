import { describe, expect, it } from "vitest";
import { jsSpecifiers, prune, publicMembers } from "./types.ts";

describe("jsSpecifiers", () => {
  it("points relative imports at .js and leaves packages and other strings alone", () => {
    expect(
      jsSpecifiers(
        [
          'import "./badge/badge.ts";',
          'import { SwellShadowElement } from "../../../runtime/element.ts";',
          "export type { Config } from './tokens.generated.ts';",
          'type T = import("./config.ts").Config;',
          'import type { X } from "some-package/x.ts";',
          'declare const tag = "swell-button.ts";',
        ].join("\n"),
      ),
    ).toBe(
      [
        'import "./badge/badge.js";',
        'import { SwellShadowElement } from "../../../runtime/element.js";',
        "export type { Config } from './tokens.generated.js';",
        'type T = import("./config.js").Config;',
        'import type { X } from "some-package/x.ts";',
        'declare const tag = "swell-button.ts";',
      ].join("\n"),
    );
  });
});

describe("publicMembers", () => {
  it("keeps the public members of a class and its nominal #private", () => {
    const declaration = publicMembers(
      [
        "export declare class SwellChip extends HTMLElement {",
        "    #private;",
        "    static styles: string;",
        "    private old;",
        "    constructor();",
        "    /** Whether the chip is disabled. */",
        "    get disabled(): boolean;",
        "    connectedCallback(): void;",
        "    focus(options?: FocusOptions): void;",
        "    protected update(name: string): void;",
        "}",
      ].join("\n"),
    );
    expect(declaration).toContain("#private;");
    expect(declaration).toContain("constructor();");
    expect(declaration).toContain(
      "/** Whether the chip is disabled. */\n    get disabled(): boolean;",
    );
    expect(declaration).toContain("focus(options?: FocusOptions): void;");
    for (const internal of ["styles", "old", "connectedCallback", "update"])
      expect(declaration).not.toContain(internal);
  });

  it("leaves a declaration without internal members as it is", () => {
    const declaration = "export type Root = Document | ShadowRoot;\n";
    expect(publicMembers(declaration)).toBe(declaration);
  });
});

describe("prune", () => {
  const files = new Map([
    [
      "dist/index.d.ts",
      [
        'import { configure } from "./config.js";',
        'import "./chip.js";',
        'export * from "./shared.js";',
        "export { configure };",
      ].join("\n"),
    ],
    [
      "dist/config.d.ts",
      [
        'import { type Config, type Unused } from "./tokens.js";',
        "/** Configures the kit. */",
        "export declare const configure: (config: Config) => void;",
        "/** The defaults, for the runtime only. */",
        "export declare const defaults: Unused;",
      ].join("\n"),
    ],
    [
      "dist/tokens.d.ts",
      [
        "export interface Config { color?: Color; }",
        "export type Color = string;",
        "export interface Unused {}",
      ].join("\n"),
    ],
    [
      "dist/chip.d.ts",
      "export declare class SwellChip {}\ndeclare global { interface HTMLElementTagNameMap { 'swell-chip': SwellChip } }",
    ],
    ["dist/shared.d.ts", "export type Shared = string;"],
    ["dist/helpers.d.ts", "export declare function helper(): void;"],
  ]);
  const published = prune(files, ["dist/index.d.ts"]);

  it("keeps an entry as it is, with the files it imports or re-exports", () => {
    expect(published.get("dist/index.d.ts")).toBe(files.get("dist/index.d.ts"));
    expect(published.get("dist/chip.d.ts")).toBe(files.get("dist/chip.d.ts"));
    expect(published.get("dist/shared.d.ts")).toBe(
      files.get("dist/shared.d.ts"),
    );
  });

  it("keeps only the declarations and imports an entry uses, with their JSDoc", () => {
    expect(published.get("dist/config.d.ts")).toBe(
      [
        'import { type Config } from "./tokens.js";',
        "/** Configures the kit. */",
        "export declare const configure: (config: Config) => void;",
        "",
      ].join("\n"),
    );
    expect(published.get("dist/tokens.d.ts")).toBe(
      "export interface Config { color?: Color; }\nexport type Color = string;\n",
    );
  });

  it("drops an import of an entry that only its internal members used", () => {
    const chart = new Map([
      [
        "dist/line-chart.d.ts",
        'import { Axes, type Scale } from "./axes.js";\nexport declare class LineChart extends Axes {}\n',
      ],
      [
        "dist/axes.d.ts",
        "export interface Scale {}\nexport declare class Axes {}\n",
      ],
    ]);
    expect(Object.fromEntries(prune(chart, ["dist/line-chart.d.ts"]))).toEqual({
      "dist/line-chart.d.ts":
        'import { Axes } from "./axes.js";\nexport declare class LineChart extends Axes {}\n',
      "dist/axes.d.ts": "export declare class Axes {}\n",
    });
  });

  it("leaves out a file no entry uses", () => {
    expect(published.has("dist/helpers.d.ts")).toBe(false);
  });
});
