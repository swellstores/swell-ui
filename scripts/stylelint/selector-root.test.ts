import stylelint from "stylelint";
import { describe, expect, it } from "vitest";
import selectorRoot from "./selector-root.js";

const config = {
  plugins: [selectorRoot],
  rules: { "swell/selector-root": true },
};

async function warnings(code: string, codeFilename: string) {
  const { results } = await stylelint.lint({ code, codeFilename, config });
  return results[0]?.warnings ?? [];
}

const input = "src/components/core/input/input.css";
const button = "src/components/core/button/button.css";
const option = "src/components/core/radio/radio-option.css";

describe("swell/selector-root", () => {
  it("accepts field selectors that start with the tag", async () => {
    const code =
      "swell-input input {}\n@media (forced-colors: active) { swell-input input {} }";
    expect(await warnings(code, input)).toEqual([]);
  });

  it("rejects a field selector without the tag", async () => {
    const result = await warnings("input {}", input);
    expect(result).toHaveLength(1);
    expect(result[0]?.text).toContain("swell-input");
  });

  it("accepts shadow selectors that start with :host", async () => {
    const code = ":host(:state(outline)) {}\n:host .icon {}";
    expect(await warnings(code, button)).toEqual([]);
  });

  it("rejects a shadow selector without :host", async () => {
    expect(await warnings(".icon {}", button)).toHaveLength(1);
  });

  it("rejects a file that mixes :host and the tag", async () => {
    expect(await warnings(":host {}\nswell-button {}", button)).toHaveLength(1);
  });

  it("takes the tag of an option stylesheet from its file name", async () => {
    expect(await warnings("swell-radio-option .row {}", option)).toEqual([]);
    const result = await warnings("swell-radio .row {}", option);
    expect(result).toHaveLength(1);
    expect(result[0]?.text).toContain("swell-radio-option");
  });

  it("ignores keyframe selectors", async () => {
    const code =
      ":host {}\n@keyframes spin { from { opacity: 0 } 50% { opacity: 1 } }";
    expect(await warnings(code, button)).toEqual([]);
  });
});
