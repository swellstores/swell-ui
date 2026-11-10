import { describe, expect, it } from "vitest";
import { jsSpecifiers } from "./types.ts";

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
