import { describe, expect, it } from "vitest";
import { barrel, handlerName, wrapper } from "./react.ts";

const card = {
  path: "src/components/payment/card/card.ts",
  declaration: {
    name: "SwellCard",
    tagName: "swell-card",
    attributes: [
      { name: "size", type: { text: '"small" | "large"' } },
      { name: "value", type: { text: "string" } },
    ],
    members: [
      { kind: "field", name: "value" },
      { kind: "field", name: "form", readonly: true },
      { kind: "field", name: "#state", privacy: "private" },
      { kind: "method", name: "focus" },
    ],
    events: [{ name: "toggle", type: { text: "ToggleEvent" } }],
  },
};

describe("React wrappers", () => {
  it("name a handler after its event", () => {
    expect(
      ["toggle", "change", "remove", "value-change"].map(handlerName),
    ).toEqual(["onToggle", "onChange", "onRemove", "onValueChange"]);
  });

  it("are a module per element that imports only its own element", () => {
    const { name, js } = wrapper(card);
    expect(name).toBe("card");
    expect(js).toBe(
      [
        'import "../elements/card.js";',
        'import { createComponent } from "./create.js";',
        "",
        'export const SwellCard = createComponent("swell-card", {"onToggle":"toggle"}, ["value"]);',
        "",
      ].join("\n"),
    );
  });

  it("type props from the element and map events to handlers", () => {
    const { dts } = wrapper(card);
    expect(dts).toContain(
      'import type { SwellCard as SwellCardElement } from "../types/components/payment/card/card.js";',
    );
    expect(dts).toContain('Partial<Pick<SwellCardElement, "value">>');
    expect(dts).toContain('"size"?: "small" | "large";');
    expect(dts).not.toContain('"value"?: string;');
    expect(dts).toContain(
      "onToggle?: (event: ToggleEvent & { currentTarget: SwellCardElement }) => void;",
    );
  });

  it("are re-exported from one barrel, which imports nothing for its side effects", () => {
    const { js, dts } = barrel([
      card,
      {
        path: "src/components/core/select/select.ts",
        declaration: { name: "SwellSelect", tagName: "swell-select" },
      },
    ]);
    const exports = [
      'export { SwellCard } from "./card.js";',
      'export { SwellSelect } from "./select.js";',
      "",
    ].join("\n");
    expect(js).toBe(exports);
    expect(dts).toBe(exports);
  });
});
