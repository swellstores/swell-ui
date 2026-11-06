import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { swellTokens } from "./vite-plugin.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const plugin = swellTokens({ root, generate: false });
const transform = (code: string, file: string) => {
  const hook = plugin.transform as (
    code: string,
    id: string,
  ) => { code: string } | null;
  return hook(code, `${root}${file}`);
};

const BUTTON = "src/components/core/button/button.css?inline";
const INPUT = "src/components/core/input/input.css";

describe("swellTokens transform", () => {
  it("reads component tokens through aliases declared on the element", () => {
    const out = transform(
      ":host { background: var(--swell-button-color-background); }",
      BUTTON,
    )?.code;
    expect(out).toContain("background: var(--_swell-button-color-background)");
    expect(out).toContain(
      ":host { --_swell-button-color-background: var(--swell-button-color-background, var(--swell-button-color-accent, var(--swell-color-accent))); }",
    );
    expect(out).toContain(
      ':host([variant="secondary"]) { --_swell-button-color-background: var(--swell-button-secondary-color-background, var(--swell-color-secondary-background)); }',
    );
  });

  it("leaves global tokens as written", () => {
    const out = transform(
      ":host { outline-color: var(--swell-focus-color); }",
      BUTTON,
    )?.code;
    expect(out).toContain("outline-color: var(--swell-focus-color)");
    expect(out).not.toContain("--_swell-focus-color");
  });

  it("points control sizes of a field component to the size's tokens", () => {
    const out = transform(
      "swell-input input { height: var(--swell-control-height); }",
      INPUT,
    )?.code;
    expect(out).toContain("height: var(--_swell-control-height)");
    expect(out).toContain(
      "swell-input { --_swell-control-height: var(--swell-control-height); }",
    );
    expect(out).toContain(
      'swell-input[size="small"] { --_swell-control-height: var(--swell-control-small-height); }',
    );
  });

  it("leaves other stylesheets alone", () => {
    expect(
      transform(
        "a { color: var(--swell-color-accent, red); }",
        ".storybook/preview.css",
      ),
    ).toBeNull();
  });

  it("rejects an unknown token", () => {
    expect(() =>
      transform(":host { color: var(--swell-nope); }", BUTTON),
    ).toThrow(/button\.css.*--swell-nope/);
  });

  it("rejects a written fallback", () => {
    expect(() =>
      transform(":host { color: var(--swell-color-accent, red); }", BUTTON),
    ).toThrow(/write tokens without a fallback/);
  });
});
