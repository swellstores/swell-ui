import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import { mount, probe } from "../../../testing/probe.ts";
import "./text.ts";

const FOREGROUND = "rgb(14, 17, 23)";

afterEach(() => {
  document.body.replaceChildren();
  configure({});
});

describe("swell-text", () => {
  it("makes a heading of level 2", async () => {
    mount('<swell-text type="heading">Delivery</swell-text>');
    await expect
      .element(page.getByRole("heading", { level: 2, name: "Delivery" }))
      .toBeInTheDocument();
  });

  it("changes only the level with the level attribute", async () => {
    const el = mount(
      '<swell-text type="heading" level="1">Checkout</swell-text>',
    );
    await expect
      .element(page.getByRole("heading", { level: 1, name: "Checkout" }))
      .toBeInTheDocument();
    expect(getComputedStyle(el).fontSize).toBe("20px");
  });

  it("makes a subheading of level 3", async () => {
    mount('<swell-text type="subheading">Shipping address</swell-text>');
    await expect
      .element(page.getByRole("heading", { level: 3 }))
      .toBeInTheDocument();
  });

  it.each(["constructor", "toString", "__proto__"])(
    "isn't a heading with the type %s",
    (type) => {
      const el = mount(`<swell-text type="${type}">Free shipping</swell-text>`);
      expect(el.hasAttribute("role")).toBe(false);
      expect(el.hasAttribute("aria-level")).toBe(false);
    },
  );

  it.each(["", 'type="caption"'])("isn't a heading with %s", async (type) => {
    mount(`<swell-text ${type}>Free shipping</swell-text>`);
    await expect.element(page.getByRole("heading")).not.toBeInTheDocument();
  });

  it("removes the heading role it set when the type changes, and keeps the host's own role", () => {
    const el = mount('<swell-text type="heading">Total</swell-text>');
    el.removeAttribute("type");
    expect(el.hasAttribute("role")).toBe(false);
    expect(el.hasAttribute("aria-level")).toBe(false);
    const own = mount(
      '<swell-text type="heading" role="note">Note</swell-text>',
    );
    expect(own.getAttribute("role")).toBe("note");
  });

  it("draws each type from its fonts", () => {
    const body = getComputedStyle(mount("<swell-text>Body</swell-text>"));
    expect([body.fontSize, body.color]).toEqual(["14px", FOREGROUND]);
    const heading = getComputedStyle(
      mount('<swell-text type="heading">Heading</swell-text>'),
    );
    expect([heading.fontSize, heading.fontWeight]).toEqual(["20px", "650"]);
    expect(
      getComputedStyle(mount('<swell-text type="caption">Caption</swell-text>'))
        .fontSize,
    ).toBe("13px");
  });

  it("takes the line height of its type", () => {
    expect(
      getComputedStyle(mount("<swell-text>Body</swell-text>")).lineHeight,
    ).toBe("21px");
    expect(
      getComputedStyle(mount('<swell-text type="heading">Heading</swell-text>'))
        .lineHeight,
    ).toBe("28px");
    expect(
      getComputedStyle(mount('<swell-text type="subheading">Sub</swell-text>'))
        .lineHeight,
    ).toBe("24px");
  });

  it("tracks subheadings at -0.01em", () => {
    const sub = getComputedStyle(
      mount('<swell-text type="subheading">Order summary</swell-text>'),
    );
    expect(parseFloat(sub.letterSpacing)).toBeCloseTo(-0.16, 2);
  });

  it("follows the configured line height", () => {
    const el = mount("<swell-text>Body</swell-text>");
    configure({ font: { leading: 1.6 } });
    expect(getComputedStyle(el).lineHeight).toBe("22.4px");
  });

  it("draws the secondary variant in the quiet color", () => {
    const el = mount(
      '<swell-text variant="secondary">Arrives in 3–5 days</swell-text>',
    );
    expect(getComputedStyle(el).color).toBe(
      probe("var(--swell-color-secondary-foreground)", "color"),
    );
  });

  it("keeps its own color inside secondary text", () => {
    const outer = mount(
      '<swell-text variant="secondary">Total <swell-text>$20</swell-text></swell-text>',
    );
    expect(
      getComputedStyle(outer.querySelector("swell-text") as Element).color,
    ).toBe(FOREGROUND);
  });

  it("follows the configured heading size", () => {
    const el = mount('<swell-text type="heading">Delivery</swell-text>');
    configure({
      components: { text: { type: { heading: { font: { size: "22px" } } } } },
    });
    expect(getComputedStyle(el).fontSize).toBe("22px");
  });

  it("isn't focusable", () => {
    expect(mount("<swell-text>Body</swell-text>").tabIndex).toBe(-1);
  });
});
