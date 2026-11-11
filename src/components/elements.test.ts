import { describe, expect, it } from "vitest";
import manifest from "../../custom-elements.json";
import { ELEMENTS } from "./elements.ts";

interface Manifest {
  modules: { path: string; declarations?: { tagName?: string }[] }[];
}

/** Every element of every module in `custom-elements.json`, by tag, with the file that defines it. */
const DECLARED = Object.fromEntries(
  (manifest as unknown as Manifest).modules.flatMap((module) =>
    (module.declarations ?? []).flatMap(({ tagName }) =>
      tagName?.startsWith("swell-") ? [[tagName, module.path]] : [],
    ),
  ),
);

describe("the elements manifest", () => {
  it("lists every element of every module in src/components", () => {
    expect(Object.keys(ELEMENTS).sort()).toEqual(Object.keys(DECLARED).sort());
  });

  it("loads each element from the file that defines it", async () => {
    for (const [tag, load] of Object.entries(ELEMENTS)) {
      await load();
      expect(customElements.get(tag), DECLARED[tag]).toBeDefined();
    }
  });
});
