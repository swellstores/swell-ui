import { describe, expect, it } from "vitest";
import { missingTargets } from "./check.ts";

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
