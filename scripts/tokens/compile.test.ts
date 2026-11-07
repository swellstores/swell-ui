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

  it("points an attribute value to the palette", () => {
    expect(chain(contract, "button.secondary.color.background")).toBe(
      "var(--swell-button-secondary-color-background, var(--swell-color-secondary-background))",
    );
  });

  it("ends a concrete component color in light-dark()", () => {
    expect(chain(contract, "status.success.color.accent")).toBe(
      "var(--swell-status-success-color-accent, light-dark(#12945e, #3ecf8e))",
    );
  });
});

describe("defaultsCss", () => {
  const css = defaultsCss(contract);

  it.each([
    "--swell-color-accent: light-dark(#3a66f5, #5b8cff);",
    "--swell-color-secondary-background: color-mix(in srgb, var(--swell-color-foreground) 4%, var(--swell-color-background));",
    '--swell-font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Helvetica, Arial, sans-serif;',
    "--swell-motion-easing: cubic-bezier(0.2, 0.8, 0.2, 1);",
    "--swell-control-small-height: 40px;",
    "--swell-focus-color: var(--swell-color-accent);",
    "--swell-font-tracking: 0em;",
    "--swell-font-leading: 1.5;",
  ])("declares %s", (declaration) => {
    expect(css).toContain(declaration);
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
