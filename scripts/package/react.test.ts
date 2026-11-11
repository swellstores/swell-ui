import { describe, expect, it } from "vitest";
import { handlerName, wrappers } from "./react.ts";

describe("React wrappers", () => {
  it("name a handler after its event", () => {
    expect(
      ["toggle", "change", "remove", "value-change"].map(handlerName),
    ).toEqual(["onToggle", "onChange", "onRemove", "onValueChange"]);
  });

  it("import their module and each own element eagerly, map events to handlers and type props from the element", () => {
    const { entry, js, dts } = wrappers("payment", [
      {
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
      },
    ]);
    expect(entry).toBe("payment");
    expect(js).toContain('import "../payment.js";');
    expect(js).toContain('import "../elements/card.js";');
    expect(js).toContain(
      'export const SwellCard = createComponent("swell-card", {"onToggle":"toggle"}, ["value"]);',
    );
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
});
