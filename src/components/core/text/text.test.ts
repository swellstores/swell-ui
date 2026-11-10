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

  it("makes a title of level 1", async () => {
    mount('<swell-text type="title">Thank you, Ada!</swell-text>');
    await expect
      .element(page.getByRole("heading", { level: 1, name: "Thank you, Ada!" }))
      .toBeInTheDocument();
  });

  it.each([
    ['type="strong" level="3"', 3],
    ['type="eyebrow" level="2"', 2],
    ['level="4"', 4],
  ])(
    "makes a heading of any type with a level: %s",
    async (attributes, level) => {
      mount(`<swell-text ${attributes}>Delivery date</swell-text>`);
      await expect
        .element(page.getByRole("heading", { level, name: "Delivery date" }))
        .toBeInTheDocument();
    },
  );

  it("ignores an invalid level: a type without a default level isn't a heading", async () => {
    mount('<swell-text type="strong" level="9">Delivery date</swell-text>');
    mount('<swell-text type="title" level="x">Thank you</swell-text>');
    await expect
      .element(page.getByRole("heading", { level: 1, name: "Thank you" }))
      .toBeInTheDocument();
    await expect
      .element(page.getByRole("heading", { name: "Delivery date" }))
      .not.toBeInTheDocument();
  });

  it("removes the heading role a level gave when the level goes, and keeps the host's own role", () => {
    const el = mount(
      '<swell-text type="strong" level="3">Billing</swell-text>',
    );
    expect(el.getAttribute("role")).toBe("heading");
    el.removeAttribute("level");
    expect(el.hasAttribute("role")).toBe(false);
    expect(el.hasAttribute("aria-level")).toBe(false);
    const own = mount(
      '<swell-text type="strong" level="3" role="note">Note</swell-text>',
    );
    expect(own.getAttribute("role")).toBe("note");
  });

  it("leaves a role the host put in place of its heading role", () => {
    const el = mount('<swell-text level="2">Billing</swell-text>');
    el.setAttribute("role", "none");
    el.removeAttribute("level");
    expect(el.getAttribute("role")).toBe("none");
    el.setAttribute("level", "3");
    expect(el.getAttribute("role")).toBe("none");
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

  it("takes the small sizes from the font group", () => {
    configure({
      font: { caption: { size: "15px" }, footnote: { size: "11px" } },
    });
    const size = (type: string) =>
      getComputedStyle(mount(`<swell-text type="${type}">Note</swell-text>`))
        .fontSize;
    expect([size("caption"), size("footnote"), size("eyebrow")]).toEqual([
      "15px",
      "11px",
      "11px",
    ]);
  });

  it.each([
    ["title", "32px", "650", "35.2px", -0.8, "none"],
    ["strong", "14px", "600", "21px", 0, "none"],
    ["footnote", "12px", "400", "18px", 0, "none"],
    ["eyebrow", "12px", "700", "18px", 0.96, "uppercase"],
  ])(
    "draws the %s type at %s, weight %s, line height %s, tracking %spx, case %s",
    (type, size, weight, leading, tracking, transform) => {
      const style = getComputedStyle(
        mount(`<swell-text type="${type}">Contact</swell-text>`),
      );
      expect([style.fontSize, style.fontWeight]).toEqual([size, weight]);
      expect(parseFloat(style.lineHeight)).toBeCloseTo(parseFloat(leading), 2);
      expect(parseFloat(style.letterSpacing) || 0).toBeCloseTo(tracking, 2);
      expect(style.textTransform).toBe(transform);
    },
  );

  it("keeps the case of its text in the other types", () => {
    expect(
      getComputedStyle(mount('<swell-text type="caption">Hint</swell-text>'))
        .textTransform,
    ).toBe("none");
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

  it("draws a host's variant in its accent, the color where there is no fill", () => {
    configure({
      color: {
        promo: {
          background: "#c2410c",
          foreground: "#ffffff",
          border: "#c2410c",
          accent: "#112233",
        },
      },
    });
    const el = mount('<swell-text variant="promo">Ends tonight</swell-text>');
    expect(getComputedStyle(el).color).toBe("rgb(17, 34, 51)");
  });

  it("keeps its own color inside secondary text", () => {
    const outer = mount(
      '<swell-text variant="secondary">Total <swell-text>$20</swell-text></swell-text>',
    );
    expect(
      getComputedStyle(outer.querySelector("swell-text") as Element).color,
    ).toBe(FOREGROUND);
  });

  it("keeps the case of its text inside an eyebrow", () => {
    const outer = mount(
      '<swell-text type="eyebrow">Paid with <swell-text>Visa</swell-text></swell-text>',
    );
    expect(
      getComputedStyle(outer.querySelector("swell-text") as Element)
        .textTransform,
    ).toBe("none");
  });

  it("follows the configured heading size", () => {
    const el = mount('<swell-text type="heading">Delivery</swell-text>');
    configure({
      components: { text: { heading: { font: { size: "22px" } } } },
    });
    expect(getComputedStyle(el).fontSize).toBe("22px");
  });

  it("isn't focusable", () => {
    expect(mount("<swell-text>Body</swell-text>").tabIndex).toBe(-1);
  });

  it("sets titles, headings and subheadings in the heading font", () => {
    configure({
      font: { heading: { family: "Georgia", weight: 400 } },
    });
    for (const type of ["title", "heading", "subheading"]) {
      const style = getComputedStyle(
        mount(`<swell-text type="${type}">Order</swell-text>`),
      );
      expect(style.fontFamily).toBe("Georgia");
      expect(style.fontWeight).toBe("400");
    }
    const body = getComputedStyle(mount("<swell-text>Order</swell-text>"));
    expect(body.fontFamily).not.toBe("Georgia");
  });
});
