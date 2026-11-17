import { describe, expect, it } from "vitest";
import { withoutEvents } from "./manifest.ts";

const manifest = {
  schemaVersion: "1.0.0",
  modules: [
    {
      kind: "javascript-module",
      path: "src/components/core/disclosure/disclosure.ts",
      declarations: [
        {
          kind: "class",
          name: "SwellDisclosure",
          tagName: "swell-disclosure",
          attributes: [{ name: "open" }, { name: "toggle" }],
          events: [{ name: "toggle", type: { text: "ToggleEvent" } }],
        },
      ],
    },
  ],
};

describe("withoutEvents", () => {
  it("leaves events to the reference, so an event can't take the place of the attribute it shares a name with", () => {
    const [declaration] =
      withoutEvents(manifest).modules[0]?.declarations ?? [];
    expect(declaration?.events).toBeUndefined();
    expect(declaration?.attributes).toEqual([
      { name: "open" },
      { name: "toggle" },
    ]);
  });
});
