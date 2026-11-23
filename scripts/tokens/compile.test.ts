import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { chain, defaultsCss } from "./compile.ts";
import { loadContract } from "./contract.ts";

const contract = loadContract(
  fileURLToPath(new URL("../../", import.meta.url)),
);

describe("chain", () => {
  it("follows references inside the component up to the first global variable", () => {
    expect(chain(contract, "button.color.background")).toBe(
      "var(--swell-button-color-background, var(--swell-button-color-accent, var(--swell-color-accent)))",
    );
  });

  it("points an attribute value to the control scale", () => {
    expect(chain(contract, "button.large.height")).toBe(
      "var(--swell-button-large-height, var(--swell-control-large-height))",
    );
  });

  it("ends a concrete component color in light-dark(), with its alpha", () => {
    expect(chain(contract, "status.danger.color.background")).toBe(
      "var(--swell-status-danger-color-background, light-dark(#d7373d17, #f2555a17))",
    );
  });

  it("points a status type to its palette color", () => {
    expect(chain(contract, "status.warning.color.accent")).toBe(
      "var(--swell-status-warning-color-accent, var(--swell-color-warning))",
    );
  });
});

describe("shadows", () => {
  it("compile to their geometry; a component draws one in the color it references", () => {
    expect(chain(contract, "button.shadow")).toBe(
      "var(--swell-button-shadow, 0px 12px 24px -16px)",
    );
    expect(defaultsCss(contract)).toContain(
      "--swell-overlay-shadow: 0px 20px 40px -18px;",
    );
  });
});

describe("defaultsCss", () => {
  const css = defaultsCss(contract);

  it.each([
    "--swell-color-accent: light-dark(#3a66f5, #5b8cff);",
    "--swell-color-warning: light-dark(#b9700a, #f0aa3c);",
    "--swell-field-focus-color-ring: light-dark(#3a66f529, #5b8cff29);",
    "--swell-color-secondary-background: light-dark(#f5f5f6, #1c1f25);",
    '--swell-font-family: -apple-system, BlinkMacSystemFont, Inter, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;',
    "--swell-motion-easing: cubic-bezier(0.2, 0.8, 0.2, 1);",
    "--swell-control-small-height: 40px;",
    "--swell-control-xsmall-height: 32px;",
    "--swell-control-large-height: 56px;",
    "--swell-control-xlarge-font-size: 18px;",
    "--swell-focus-color: var(--swell-color-accent);",
    "--swell-font-tracking: 0em;",
    "--swell-font-leading: 1.5;",
  ])("declares %s", (declaration) => {
    expect(css).toContain(declaration);
  });

  it("points the roles a variant shares with other colors to them", () => {
    expect(css).toContain(
      "--swell-color-secondary-border: var(--swell-color-border);",
    );
    expect(css).toContain(
      "--swell-color-secondary-accent: var(--swell-color-muted);",
    );
    expect(css).toContain(
      "--swell-color-muted: var(--swell-color-secondary-foreground);",
    );
  });

  it("declares only global tokens, on :root", () => {
    expect(css.startsWith(":root {")).toBe(true);
    expect(css).not.toContain("--swell-button-");
  });
});

describe("CSS naming", () => {
  it("defines cssVar and familyName once, in src/runtime/css.ts, for the token tool and the runtime", () => {
    const root = fileURLToPath(new URL("../../", import.meta.url));
    const defining = ["scripts/tokens", "src/runtime"]
      .flatMap((folder) =>
        readdirSync(path.join(root, folder)).map((file) => `${folder}/${file}`),
      )
      .filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"))
      .filter((file) =>
        /\b(?:const|function)\s+(?:cssVar|familyName)\b/.test(
          readFileSync(path.join(root, file), "utf8"),
        ),
      );
    expect(defining).toEqual(["src/runtime/css.ts"]);
  });
});
