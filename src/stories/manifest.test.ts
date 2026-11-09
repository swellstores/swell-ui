import { describe, expect, it } from "vitest";
import { publicManifest } from "./manifest.ts";

const manifest = {
  schemaVersion: "1.0.0",
  modules: [
    {
      kind: "javascript-module",
      path: "src/components/core/button/button.ts",
      declarations: [
        {
          kind: "class",
          name: "SwellButton",
          tagName: "swell-button",
          attributes: [{ name: "disabled" }, { name: "toggle" }],
          events: [{ name: "toggle", type: { text: "ToggleEvent" } }],
          members: [
            { kind: "field", name: "disabled" },
            { kind: "field", name: "type" },
            { kind: "field", name: "group", static: true },
            { kind: "field", name: "#formDisabled", privacy: "private" },
            { kind: "field", name: "internals", privacy: "protected" },
            { kind: "method", name: "checkValidity" },
            { kind: "method", name: "formDisabledCallback" },
            { kind: "method", name: "connectedCallback" },
          ],
        },
      ],
    },
  ],
};

describe("publicManifest", () => {
  it("keeps only the public instance API of every element", () => {
    const [module] = publicManifest(manifest).modules;
    const members = module?.declarations?.[0]?.members?.map(
      (member) => member.name,
    );
    expect(members).toEqual(["disabled", "type", "checkValidity"]);
    expect(module?.declarations?.[0]?.attributes).toEqual([
      { name: "disabled" },
      { name: "toggle" },
    ]);
  });

  it("leaves events to the reference, so an event can't take the place of the attribute it shares a name with", () => {
    const [module] = publicManifest(manifest).modules;
    expect(module?.declarations?.[0]?.events).toBeUndefined();
  });
});
