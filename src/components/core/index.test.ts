import { afterEach, describe, expect, it } from "vitest";
import manifest from "../../../custom-elements.json";
import "./index.ts";

interface Manifest {
  modules: { declarations?: { tagName?: string }[] }[];
}

/** Every element of the core bundle, from the manifest, so a new component is checked too. */
const TAGS = (manifest as unknown as Manifest).modules
  .flatMap((module) => module.declarations ?? [])
  .flatMap(({ tagName }) => (tagName?.startsWith("swell-") ? [tagName] : []));

afterEach(() => document.body.replaceChildren());

describe("the core bundle", () => {
  it("lists its elements in the manifest", () => {
    expect(TAGS).toContain("swell-badge");
    expect(TAGS).toContain("swell-input");
  });

  it.each(TAGS)("hides %s with the hidden attribute", (tag) => {
    const el = document.createElement(tag);
    el.setAttribute("label", "Label");
    el.textContent = "Text";
    el.hidden = true;
    document.body.append(el);
    expect(getComputedStyle(el).display).toBe("none");
  });
});
