import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, onTestFinished } from "vitest";
import { bundle, missingElements, missingTargets } from "./check.ts";
import { writeWrappers } from "./react.ts";

describe("missingTargets", () => {
  const files = ["dist/index.js", "dist/types/index.d.ts", "tokens/color.json"];

  it("finds every target, conditions and patterns included", () => {
    expect(
      missingTargets(
        {
          ".": { types: "./dist/types/index.d.ts", default: "./dist/index.js" },
          "./tokens/*": "./tokens/*",
        },
        files,
      ),
    ).toEqual([]);
  });

  it("names a target the package lacks", () => {
    expect(
      missingTargets(
        { "./react": "./dist/react/index.js", "./vue": "./dist/vue/*.d.ts" },
        files,
      ),
    ).toEqual(["./dist/react/index.js", "./dist/vue/*.d.ts"]);
  });
});

describe("missingElements", () => {
  it("names each element without its eager entry and declaration", () => {
    const modules = [
      {
        path: "src/components/core/text/text.ts",
        declarations: [{ tagName: "swell-text" }],
      },
      {
        path: "src/components/core/tabs/tab.ts",
        declarations: [{ tagName: "swell-tab" }],
      },
      { path: "src/runtime/text-field.ts", declarations: [{}] },
    ];
    expect(
      missingElements(modules, [
        "dist/elements/text.js",
        "dist/elements/text.d.ts",
        "dist/elements/tab.js",
      ]),
    ).toEqual(["dist/elements/tab.d.ts"]);
  });
});

describe("bundle", () => {
  /** A package with the kit's `exports` and `sideEffects`, the generated wrappers of a button and a select, and elements that register themselves. */
  function fixture() {
    const root = mkdtempSync(path.join(tmpdir(), "swell-ui-package-"));
    onTestFinished(() => rmSync(root, { recursive: true, force: true }));
    const pkg = JSON.parse(readFileSync("package.json", "utf8")) as Record<
      string,
      unknown
    >;
    const write = (file: string, content: string) => {
      mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      writeFileSync(path.join(root, file), content);
    };
    write(
      "package.json",
      JSON.stringify({
        name: pkg.name,
        type: pkg.type,
        exports: pkg.exports,
        sideEffects: pkg.sideEffects,
      }),
    );
    write(
      "custom-elements.json",
      JSON.stringify({
        modules: ["button", "select"].map((name) => ({
          path: `src/components/core/${name}/${name}.ts`,
          declarations: [
            {
              name: `Swell${name[0]?.toUpperCase()}${name.slice(1)}`,
              tagName: `swell-${name}`,
            },
          ],
        })),
      }),
    );
    write(
      "dist/react/create.js",
      "export const createComponent = (tag) => tag;\n",
    );
    for (const name of ["button", "select"]) {
      write(
        `dist/elements/${name}.js`,
        `export * from "../chunks/${name}-hash.js";\n`,
      );
      write(
        `dist/chunks/${name}-hash.js`,
        `export class Element extends HTMLElement {}\ncustomElements.define("swell-${name}-element", Element);\n`,
      );
    }
    writeWrappers(root);
    return root;
  }

  it("keeps only the React wrappers a host imports, with their elements", async () => {
    const code = await bundle(
      fixture(),
      'import { SwellButton } from "@swell/swell-ui/react";\nconsole.log(SwellButton);\n',
    );
    expect(code).toContain('"swell-button-element"');
    expect(code).not.toContain('"swell-select-element"');
    expect(code).not.toContain('"swell-select"');
  });

  it("keeps an element a host imports for its side effects", async () => {
    const code = await bundle(
      fixture(),
      'import "@swell/swell-ui/elements/select";\n',
    );
    expect(code).toContain('"swell-select-element"');
  });
});
