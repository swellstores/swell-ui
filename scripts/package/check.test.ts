import { describe, expect, it } from "vitest";
import { missingElements, missingTargets } from "./check.ts";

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
