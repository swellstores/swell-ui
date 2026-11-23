import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import { mount, probe, tabFromField } from "../../../testing/probe.ts";
import "./badge.ts";

const ICON =
  '<svg slot="start" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M5 12h14"/></svg>';
const TRANSPARENT = "rgba(0, 0, 0, 0)";

afterEach(() => {
  document.body.replaceChildren();
  configure({});
});

describe("swell-badge", () => {
  it("is plain text: no role and no tab stop", async () => {
    tabFromField();
    const el = mount("<swell-badge>Every 2 weeks</swell-badge>");
    const after = mount<HTMLInputElement>('<input aria-label="After">');
    expect(el.hasAttribute("role")).toBe(false);
    expect(el.tabIndex).toBe(-1);
    await userEvent.tab();
    expect(document.activeElement).toBe(after);
  });

  it("is 24px high with 8px sides and a 12px/600 label", () => {
    const style = getComputedStyle(
      mount("<swell-badge>Every 2 weeks</swell-badge>"),
    );
    expect(style.height).toBe("24px");
    expect([style.paddingInlineStart, style.paddingInlineEnd]).toEqual([
      "8px",
      "8px",
    ]);
    expect([style.fontSize, style.fontWeight]).toEqual(["12px", "600"]);
  });

  it.each([
    ["xsmall", 16, 4, 10, "700"],
    ["small", 20, 6, 11, "700"],
    ["medium", 24, 8, 12, "600"],
    ["large", 28, 9.67, 13, "600"],
    ["xlarge", 32, 11.33, 14, "600"],
  ])(
    "takes size %s: %spx high with %spx sides, a %spx/%s label and an icon 1px larger",
    (size, height, side, text, weight) => {
      const el = mount(
        `<swell-badge size="${size}">${ICON}Every 2 weeks</swell-badge>`,
      );
      const style = getComputedStyle(el);
      expect(style.height).toBe(`${height}px`);
      expect(parseFloat(style.paddingInlineStart)).toBeCloseTo(side, 1);
      expect([style.fontSize, style.fontWeight]).toEqual([`${text}px`, weight]);
      const icon = (
        el.querySelector("svg") as SVGElement
      ).getBoundingClientRect();
      expect([icon.width, icon.height]).toEqual([text + 1, text + 1]);
      expect(style.columnGap).toBe(`${text - 7}px`);
      const count = mount(
        `<swell-badge appearance="filled" size="${size}">2</swell-badge>`,
      ).getBoundingClientRect();
      expect([count.width, count.height]).toEqual([height, height]);
    },
  );

  it("is a pill whatever the configuration says", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    configure({
      border: { radius: "0px" },
      components: { badge: { border: { radius: "0px" } } },
    } as never);
    expect(String(warn.mock.calls[0]?.[0])).toContain(
      "components.badge.border",
    );
    expect(
      getComputedStyle(mount("<swell-badge>New</swell-badge>"))
        .borderTopLeftRadius,
    ).toBe("999px");
    warn.mockRestore();
  });

  it("takes the text of a medium badge from font.footnote.size", () => {
    configure({ font: { footnote: { size: "13px" } } });
    const size = (attributes: string) =>
      getComputedStyle(mount(`<swell-badge ${attributes}>2</swell-badge>`))
        .fontSize;
    expect([size(""), size('size="small"')]).toEqual(["13px", "11px"]);
  });

  it("makes a circle of a one-digit count", () => {
    const box = mount(
      '<swell-badge appearance="filled" size="small">2</swell-badge>',
    ).getBoundingClientRect();
    expect([box.width, box.height]).toEqual([20, 20]);
    expect(
      getComputedStyle(document.querySelector("swell-badge") as Element)
        .borderTopLeftRadius,
    ).toBe("999px");
  });

  it("is an outline by default: transparent, with a border and the foreground text", () => {
    const el = mount("<swell-badge>Every 2 weeks</swell-badge>");
    expect(el.matches(":state(outline)")).toBe(true);
    const style = getComputedStyle(el);
    expect(style.backgroundColor).toBe(TRANSPARENT);
    expect(style.borderTopWidth).toBe("1px");
    expect(style.borderTopColor).toBe(
      probe("var(--swell-color-border)", "border-top-color"),
    );
    expect(style.color).toBe(probe("var(--swell-color-foreground)", "color"));
  });

  it("fills a primary badge with the foreground, without a border", () => {
    const style = getComputedStyle(
      mount('<swell-badge appearance="filled">2</swell-badge>'),
    );
    expect(style.backgroundColor).toBe(probe("var(--swell-color-foreground)"));
    expect(style.borderTopWidth).toBe("0px");
    expect(style.color).toBe(probe("var(--swell-color-background)", "color"));
  });

  it("draws an outline secondary badge in the quiet text, apart from a primary one", () => {
    const primary = getComputedStyle(mount("<swell-badge>New</swell-badge>"));
    const secondary = getComputedStyle(
      mount('<swell-badge variant="secondary">New</swell-badge>'),
    );
    expect(secondary.color).toBe(
      probe("var(--swell-color-secondary-foreground)", "color"),
    );
    expect(secondary.color).not.toBe(primary.color);
  });

  it("draws an outline secondary badge from the secondary palette", () => {
    configure({ color: { secondary: { accent: "#112233" } } });
    const secondary = getComputedStyle(
      mount('<swell-badge variant="secondary">New</swell-badge>'),
    );
    expect(secondary.color).toBe("rgb(17, 34, 51)");
    expect(secondary.borderTopColor).toBe(
      probe("var(--swell-color-secondary-border)", "color"),
    );
  });

  it("fills a secondary badge from the quiet palette", () => {
    const style = getComputedStyle(
      mount(
        '<swell-badge variant="secondary" appearance="filled">25% off</swell-badge>',
      ),
    );
    expect(style.backgroundColor).toBe(
      probe("var(--swell-color-secondary-background)"),
    );
    expect(style.color).toBe(
      probe("var(--swell-color-secondary-foreground)", "color"),
    );
  });

  it("follows the configured appearance", () => {
    const el = mount("<swell-badge>New</swell-badge>");
    configure({ components: { badge: { appearance: "filled" } } });
    expect(el.matches(":state(filled)")).toBe(true);
  });

  it("draws each look from its own color token, and the secondary variant from its palette", () => {
    configure({
      color: { secondary: { border: "#505050", accent: "#606060" } },
      components: {
        badge: {
          color: {
            background: "#101010",
            foreground: "#202020",
            border: "#303030",
            accent: "#404040",
          },
        },
      },
    });
    const filled = getComputedStyle(
      mount('<swell-badge appearance="filled">2</swell-badge>'),
    );
    expect([filled.backgroundColor, filled.color]).toEqual([
      "rgb(16, 16, 16)",
      "rgb(32, 32, 32)",
    ]);
    const outline = getComputedStyle(mount("<swell-badge>New</swell-badge>"));
    expect([outline.borderTopColor, outline.color]).toEqual([
      "rgb(48, 48, 48)",
      "rgb(64, 64, 64)",
    ]);
    const secondary = getComputedStyle(
      mount('<swell-badge variant="secondary">New</swell-badge>'),
    );
    expect([secondary.borderTopColor, secondary.color]).toEqual([
      "rgb(80, 80, 80)",
      "rgb(96, 96, 96)",
    ]);
  });

  it.each([
    ["danger", "rgba(215, 55, 61, 0.09)"],
    ["success", "rgba(18, 148, 94, 0.09)"],
    ["warning", "rgba(185, 112, 10, 0.09)"],
  ])(
    "draws a %s badge in its type's colors: a soft fill or a border, with the foreground text",
    (type, fill) => {
      const filled = getComputedStyle(
        mount(
          `<swell-badge type="${type}" appearance="filled">Paid</swell-badge>`,
        ),
      );
      expect([filled.backgroundColor, filled.color]).toEqual([
        fill,
        probe("var(--swell-color-foreground)", "color"),
      ]);
      const outline = getComputedStyle(
        mount(`<swell-badge type="${type}">Paid</swell-badge>`),
      );
      expect([outline.borderTopColor, outline.color]).toEqual([
        probe(`var(--swell-color-${type})`, "border-top-color"),
        probe("var(--swell-color-foreground)", "color"),
      ]);
    },
  );

  it("takes a type's colors from its configuration, and the text of an outline one from the badge's", () => {
    configure({
      components: {
        badge: {
          color: { accent: "#404040" },
          success: {
            color: {
              background: "#101010",
              foreground: "#202020",
              border: "#303030",
            },
          },
        },
      },
    });
    const filled = getComputedStyle(
      mount(
        '<swell-badge type="success" appearance="filled">Paid</swell-badge>',
      ),
    );
    expect([filled.backgroundColor, filled.color]).toEqual([
      "rgb(16, 16, 16)",
      "rgb(32, 32, 32)",
    ]);
    const outline = getComputedStyle(
      mount('<swell-badge type="success">Paid</swell-badge>'),
    );
    expect([outline.borderTopColor, outline.color]).toEqual([
      "rgb(48, 48, 48)",
      "rgb(64, 64, 64)",
    ]);
  });

  it("takes wider sides from badge.padding at its size, and never narrower ones", () => {
    configure({ components: { badge: { padding: "10px" } } });
    const sides = (markup: string) =>
      getComputedStyle(mount(markup)).paddingInlineStart;
    expect(sides("<swell-badge>New</swell-badge>")).toBe("10px");
    expect(sides('<swell-badge size="small">2</swell-badge>')).toBe("6px");
    configure({ components: { badge: { padding: "2px" } } });
    expect(sides("<swell-badge>New</swell-badge>")).toBe("8px");
  });

  it("draws the border of a filled badge when badge.filled.border is solid: its own, its variant's or its type's", () => {
    const filled = (attributes: string) =>
      mount(`<swell-badge appearance="filled" ${attributes}>New</swell-badge>`);
    const plain = filled("");
    expect(getComputedStyle(plain).borderTopWidth).toBe("0px");
    configure({
      color: { secondary: { border: "#505050" } },
      components: {
        badge: {
          filled: { border: "solid" },
          color: { border: "#303030" },
          success: { color: { border: "#707070" } },
        },
      },
    });
    expect(plain.matches(":state(filled-border)")).toBe(true);
    const border = (el: HTMLElement) => {
      const style = getComputedStyle(el);
      return [style.borderTopWidth, style.borderTopColor];
    };
    expect(border(plain)).toEqual(["1px", "rgb(48, 48, 48)"]);
    expect(border(filled('variant="secondary"'))).toEqual([
      "1px",
      "rgb(80, 80, 80)",
    ]);
    expect(border(filled('type="success"'))).toEqual([
      "1px",
      "rgb(112, 112, 112)",
    ]);
  });

  it("keeps the kit's tracking inside a tracked parent", () => {
    const el = mount(
      '<div style="letter-spacing: 3px"><swell-badge>New</swell-badge></div>',
    ).querySelector("swell-badge") as Element;
    expect(parseFloat(getComputedStyle(el).letterSpacing) || 0).toBe(0);
  });

  it("draws a filled secondary badge from the secondary palette", () => {
    configure({
      color: { secondary: { background: "#e4e7ec", foreground: "#0e1117" } },
    });
    const style = getComputedStyle(
      mount(
        '<swell-badge variant="secondary" appearance="filled">25% off</swell-badge>',
      ),
    );
    expect(style.backgroundColor).toBe("rgb(228, 231, 236)");
    expect(style.color).toBe("rgb(14, 17, 23)");
  });

  it("draws a start icon at 13px, 5px from the text", () => {
    const el = mount(`<swell-badge>${ICON}Every 2 weeks</swell-badge>`);
    const box = (el.querySelector("svg") as SVGElement).getBoundingClientRect();
    expect([box.width, box.height]).toEqual([13, 13]);
    expect(getComputedStyle(el).columnGap).toBe("5px");
  });
});
