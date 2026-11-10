import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { loadContract } from "./contract.ts";
import { tokenFilesOnDisk } from "./files.ts";
import { GENERATED_MODULE, generateRuntimeModule } from "./generate.ts";
import { swellTokens } from "./vite-plugin.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const plugin = swellTokens({ root });
const transform = (code: string, file: string) => {
  const hook = plugin.transform as (
    code: string,
    id: string,
  ) => { code: string } | null;
  return hook(code, `${root}${file}`);
};

const BUTTON = "src/components/core/button/button.css?inline";
const INPUT = "src/components/core/input/input.css";
const RADIO_OPTION = "src/components/core/radio/radio-option.css";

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
    expect(out).not.toContain("[variant");
  });

  it("points an element with an attribute value to that value's tokens", () => {
    const out = transform(
      ":host { height: var(--swell-button-height); }",
      BUTTON,
    )?.code;
    expect(out).toContain(
      ':host([size="large"]) { --_swell-button-height: var(--swell-button-large-height, var(--swell-control-large-height)); }',
    );
  });

  it("rewrites an option stylesheet with the tokens of its component", () => {
    const out = transform(
      ":host { border-radius: var(--swell-radio-border-radius); }",
      RADIO_OPTION,
    )?.code;
    expect(out).toContain("border-radius: var(--_swell-radio-border-radius)");
    expect(out).toContain(
      ":host { --_swell-radio-border-radius: var(--swell-radio-border-radius, var(--swell-border-radius)); }",
    );
  });

  it("takes the tag of an option stylesheet from its file name", () => {
    const out = transform(
      "swell-radio-option .row { border-radius: var(--swell-radio-border-radius); }",
      RADIO_OPTION,
    )?.code;
    expect(out).toContain(
      "swell-radio-option { --_swell-radio-border-radius: var(--swell-radio-border-radius, var(--swell-border-radius)); }",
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

  it("leaves the font sizes as written on an element with a type", () => {
    const out = transform(
      ":host { font-size: var(--swell-font-size); }",
      "src/components/core/text/text.css",
    )?.code;
    expect(out).toContain("font-size: var(--swell-font-size)");
    expect(out).not.toContain("--_swell-font-size");
    expect(out).not.toContain('[type="caption"]');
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

  it("reads the control size of an option from the aliases its component declares, so the option takes the component's size", () => {
    const out = transform(
      ":host { padding: var(--swell-control-font-size); }",
      "src/components/core/select/select-option.css",
    )?.code;
    expect(out).toContain(
      "padding: var(--_swell-control-font-size, var(--swell-control-font-size))",
    );
    expect(out).not.toContain(":host { --_swell-control-font-size");
    expect(out).not.toContain("[size=");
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

  it("rejects a mix of a token: colors come from tokens as they are", () => {
    expect(() =>
      transform(
        ":host { background: color-mix(in srgb, var(--swell-color-accent) 7%, transparent); }",
        BUTTON,
      ),
    ).toThrow(/button\.css.*mix/);
    expect(
      transform(
        ":host { background: color-mix(in srgb, currentcolor 6%, transparent); }",
        BUTTON,
      ),
    ).not.toBeNull();
    expect(
      transform(
        ":host { box-shadow: 0 0 0 1px color-mix(in srgb, currentcolor 6%, transparent), 0 1px 3px var(--swell-button-color-shadow); }",
        BUTTON,
      ),
    ).not.toBeNull();
    expect(
      transform(
        ":host { /* no color-mix() here */ color: var(--swell-button-color-accent); }",
        BUTTON,
      ),
    ).not.toBeNull();
    expect(() =>
      transform(
        ":host { background: rgb(from var(--swell-color-accent) r g b / 16%); }",
        BUTTON,
      ),
    ).toThrow(/button\.css.*mix/);
  });

  it("rejects a written fallback", () => {
    expect(() =>
      transform(":host { color: var(--swell-color-accent, red); }", BUTTON),
    ).toThrow(/write tokens without a fallback/);
  });
});

describe("swellTokens and the generated module", () => {
  /** A copy of the token contract in a temporary folder, with `module` as its generated module. */
  function copy(module: string) {
    const dir = mkdtempSync(path.join(tmpdir(), "swell-tokens-"));
    for (const file of ["resolver.json", ...tokenFilesOnDisk(root)]) {
      mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
      cpSync(path.join(root, file), path.join(dir, file));
    }
    mkdirSync(path.join(dir, "src/runtime"), { recursive: true });
    writeFileSync(path.join(dir, GENERATED_MODULE), module);
    return dir;
  }

  function start(dir: string, command: "build" | "serve") {
    const instance = swellTokens({ root: dir });
    const warn = vi.fn();
    (instance.configResolved as (config: { command: string }) => void)({
      command,
    });
    const run = () =>
      (
        instance.buildStart as unknown as (this: { warn: typeof warn }) => void
      ).call({
        warn,
      });
    return { run, warn };
  }

  const read = (dir: string) =>
    readFileSync(path.join(dir, GENERATED_MODULE), "utf8");

  it("stops a build when the module is stale and leaves the file alone", () => {
    const dir = copy("// stale\n");
    expect(start(dir, "build").run).toThrow(/stale.*npm run tokens/);
    expect(read(dir)).toBe("// stale\n");
  });

  it("warns on the dev server when the module is stale and leaves the file alone", () => {
    const dir = copy("// stale\n");
    const { run, warn } = start(dir, "serve");
    run();
    expect(warn).toHaveBeenCalledWith(
      expect.stringMatching(/stale.*npm run tokens/),
    );
    expect(read(dir)).toBe("// stale\n");
  });

  it("stays quiet when the module is current", () => {
    const dir = copy(generateRuntimeModule(loadContract(root)));
    const { run, warn } = start(dir, "build");
    expect(run).not.toThrow();
    expect(warn).not.toHaveBeenCalled();
  });
});
