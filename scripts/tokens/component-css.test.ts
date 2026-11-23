import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { cssVar } from "../../src/runtime/css.ts";
import { loadContract } from "./contract.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const contract = loadContract(root);
const byCss = new Map(
  [...contract.tokens.values()].map((token) => [cssVar(token.name), token]),
);

/** The skeleton card reads the option card's radius, so it matches the option it stands in for. */
const ALLOWED = new Set(["skeleton → radio.border.radius"]);

const stylesheets = readdirSync(path.join(root, "src/components"), {
  recursive: true,
  encoding: "utf8",
}).filter((file) => file.endsWith(".css"));

describe("component stylesheets", () => {
  it.each(stylesheets)(
    "%s reads its own tokens and the foundations",
    (file) => {
      const component = path.basename(path.dirname(file));
      const css = readFileSync(path.join(root, "src/components", file), "utf8");
      const foreign = [...css.matchAll(/var\(\s*(--swell-[a-z0-9-]+)/g)]
        .map(([, name]) => byCss.get(name as string))
        .filter(
          (token) => token?.layer === "components" && token.group !== component,
        )
        .map((token) => `${component} → ${token?.name}`)
        .filter((read) => !ALLOWED.has(read));
      expect(foreign).toEqual([]);
    },
  );

  // color.secondary.foreground is the text on the secondary fill, such as a quiet status message; muted text reads color.muted
  it.each(stylesheets)(
    "%s draws muted text in color.muted, not in the secondary palette's text",
    (file) => {
      const css = readFileSync(path.join(root, "src/components", file), "utf8");
      const onFill = path.basename(file) === "status.css";
      expect(
        !onFill && css.includes("--swell-color-secondary-foreground"),
      ).toBe(false);
    },
  );
});

/** The stylesheet without its forced-colors blocks, which draw in system colors and widths of their own. */
function outsideForcedColors(css: string): string {
  let out = css;
  for (;;) {
    const start = out.search(/@media \(forced-colors: active\)\s*\{/);
    if (start < 0) return out;
    let depth = 0;
    let end = out.indexOf("{", start);
    for (; end < out.length; end++) {
      if (out[end] === "{") depth++;
      if (out[end] === "}" && --depth === 0) break;
    }
    out = out.slice(0, start) + out.slice(end + 1);
  }
}

/** The spinner's stroke is part of its drawing, as an icon's is. */
const DRAWINGS = ["border: 2px solid currentcolor;"];

const LITERALS: [string, RegExp][] = [
  [
    "a border width",
    /\b\d+(\.\d+)?px\s+solid\b|border(-[a-z]+)*-width:[^;]*\d(\.\d+)?px/,
  ],
  ["a font weight", /font-weight:\s*\d|\bfont:\s*\d/],
  ["a shadow's geometry", /box-shadow:[^;]*?(^|[\s(])-?[1-9]\d*(\.\d+)?px/m],
];

describe("component stylesheets take strokes, weights and shadows from tokens", () => {
  it.each(stylesheets)("%s", (file) => {
    const css = outsideForcedColors(
      readFileSync(path.join(root, "src/components", file), "utf8").replace(
        /\/\*[\s\S]*?\*\//g,
        "",
      ),
    );
    const drawn = DRAWINGS.reduce((rest, line) => rest.replace(line, ""), css);
    const found = LITERALS.filter(([, literal]) => literal.test(drawn)).map(
      ([what]) => what,
    );
    expect(found).toEqual([]);
  });

  it("would catch each literal", () => {
    for (const css of [
      ":host { border: 1px solid red; }",
      ":host { border-width: 1.5px; }",
      ":host { border-width: 0 0 1px; }",
      ":host { font-weight: 600; }",
      ":host { font: 700 14px / 1 serif; }",
      ":host { box-shadow: 0 2px 4px red; }",
    ])
      expect(LITERALS.some(([, literal]) => literal.test(css))).toBe(true);
    expect(
      outsideForcedColors(
        "@media (forced-colors: active) { :host { border: 1px solid CanvasText; } }",
      ).trim(),
    ).toBe("");
  });
});
