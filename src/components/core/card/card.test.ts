import { afterEach, describe, expect, it } from "vitest";
import { configure } from "../../../runtime/config.ts";
import {
  emulatesForcedColors,
  inForcedColors,
  mount,
  probe,
} from "../../../testing/probe.ts";
import "./card.ts";

afterEach(() => {
  configure({});
  document.body.replaceChildren();
});

const style = (html: string) => getComputedStyle(mount(html));

describe("swell-card", () => {
  it("is a box with a border in the outline appearance by default", () => {
    const card = style("<swell-card>Order details</swell-card>");
    expect(card.display).toBe("block");
    expect(card.backgroundColor).toBe(probe("var(--swell-color-background)"));
    expect([card.borderTopWidth, card.borderTopStyle]).toEqual([
      "1px",
      "solid",
    ]);
    expect(card.borderTopColor).toBe(
      probe("var(--swell-color-border)", "color"),
    );
    expect(card.paddingTop).toBe("16px");
    expect(card.borderTopLeftRadius).toBe(
      probe("var(--swell-border-radius)", "border-top-left-radius"),
    );
  });

  it("fills itself with the quiet background and draws no border when filled", () => {
    const card = style('<swell-card appearance="filled">Save</swell-card>');
    expect(card.backgroundColor).toBe(
      probe("var(--swell-color-secondary-background)"),
    );
    expect(card.borderTopStyle).toBe("none");
  });

  it("takes its appearance from the setting", () => {
    configure({ components: { card: { appearance: "filled" } } });
    const card = mount("<swell-card>Save</swell-card>");
    expect(card.matches(":state(filled)")).toBe(true);
    expect(getComputedStyle(card).borderTopStyle).toBe("none");
  });

  it.each([
    ["xsmall", "14px"],
    ["medium", "16px"],
    ["xlarge", "20px"],
  ])("pads itself by the text of size %s: %s", (size, padding) => {
    expect(style(`<swell-card size="${size}">A</swell-card>`).paddingLeft).toBe(
      padding,
    );
  });

  it("takes its corners and colors from its tokens", () => {
    configure({
      components: {
        card: {
          border: { radius: "12px" },
          color: { background: "#fafafa", border: "#123456" },
        },
      },
    });
    const card = style("<swell-card>A</swell-card>");
    expect(card.borderTopLeftRadius).toBe("12px");
    expect(card.backgroundColor).toBe("rgb(250, 250, 250)");
    expect(card.borderTopColor).toBe("rgb(18, 52, 86)");
  });

  it("takes more padding from card.padding, at its sides and top and bottom apart, and never less", () => {
    const padding = () => {
      const card = style("<swell-card>Order details</swell-card>");
      return [card.paddingTop, card.paddingInlineStart];
    };
    expect(padding()).toEqual(["16px", "16px"]);
    configure({ components: { card: { padding: { inline: "18px" } } } });
    expect(padding()).toEqual(["16px", "18px"]);
    configure({
      components: { card: { padding: { block: "20px", inline: "4px" } } },
    });
    expect(padding()).toEqual(["20px", "16px"]);
  });

  it("lets the host set its padding", () => {
    mount("<style>swell-card.flush { padding: 0 }</style>");
    expect(style('<swell-card class="flush">A</swell-card>').paddingTop).toBe(
      "0px",
    );
  });

  it.skipIf(!emulatesForcedColors)(
    "keeps a border round a filled card in forced colors, where its fill is gone",
    () =>
      inForcedColors(() => {
        const card = getComputedStyle(
          mount('<swell-card appearance="filled">Save</swell-card>'),
        );
        expect(card.borderTopStyle).toBe("solid");
      }),
  );
});
