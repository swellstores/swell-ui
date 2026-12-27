import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import { mount, probe } from "../../../testing/probe.ts";
import "../badge/badge.ts";
import "./thumbnail.ts";

const IMAGE =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="40" height="20" fill="#c00"/></svg>',
  );
const box = (node: Element) => node.getBoundingClientRect();
/** The box that cuts the thumbnail's content at its corners and draws its border. */
const frame = (el: Element) =>
  el.shadowRoot?.querySelector(".box") as HTMLElement;

afterEach(() => {
  configure({});
  document.body.replaceChildren();
});

describe("swell-thumbnail", () => {
  it.each([
    ["xsmall", 32, 12],
    ["medium", 48, 17],
    ["large", 56, 20],
  ])(
    "is a square of the control height at size %s, %spx, with initials at %spx",
    (size, height, text) => {
      const el = mount(`<swell-thumbnail size="${size}">ak</swell-thumbnail>`);
      expect([box(el).width, box(el).height]).toEqual([height, height]);
      const style = getComputedStyle(el);
      expect(Math.abs(parseFloat(style.fontSize) - text)).toBeLessThan(0.5);
      expect([style.fontWeight, style.textTransform]).toEqual([
        "650",
        "uppercase",
      ]);
    },
  );

  it("fills with the accent and draws its initials in the background color; secondary is quiet with a border", () => {
    const primary = mount("<swell-thumbnail>AK</swell-thumbnail>");
    expect(getComputedStyle(primary).backgroundColor).toBe(
      probe("var(--swell-color-accent)"),
    );
    expect(getComputedStyle(frame(primary), "::after").borderTopColor).toBe(
      "rgba(0, 0, 0, 0)",
    );
    expect(getComputedStyle(primary).color).toBe(
      probe("var(--swell-color-background)", "color"),
    );
    const secondary = mount(
      '<swell-thumbnail variant="secondary">O</swell-thumbnail>',
    );
    expect(getComputedStyle(secondary).backgroundColor).toBe(
      probe("var(--swell-color-secondary-background)"),
    );
    expect(getComputedStyle(secondary).color).toBe(
      probe("var(--swell-color-secondary-foreground)", "color"),
    );
    expect(getComputedStyle(frame(secondary), "::after").borderTopColor).toBe(
      probe("var(--swell-color-border)", "color"),
    );
  });

  it("rounds its corners by the token, and fully as a circle", () => {
    configure({ components: { thumbnail: { border: { radius: "12px" } } } });
    const radius = (html: string) =>
      getComputedStyle(frame(mount(html))).borderTopLeftRadius;
    expect(radius("<swell-thumbnail>A</swell-thumbnail>")).toBe("12px");
    expect(radius('<swell-thumbnail shape="circle">A</swell-thumbnail>')).toBe(
      "999px",
    );
  });

  it("covers its box with an image and clips it to its corners", async () => {
    const el = mount(
      `<swell-thumbnail size="large"><img src="${IMAGE}" alt=""></swell-thumbnail>`,
    );
    const img = el.querySelector("img") as HTMLImageElement;
    await img.decode();
    expect([box(img).width, box(img).height]).toEqual([56, 56]);
    expect(getComputedStyle(img).objectFit).toBe("cover");
    expect(getComputedStyle(frame(el)).overflow).toBe("clip");
  });

  it("draws an icon at half its height less 4px", () => {
    const el = mount(
      '<swell-thumbnail size="large"><svg viewBox="0 0 24 24" aria-hidden="true"></svg></swell-thumbnail>',
    );
    expect(box(el.querySelector("svg") as SVGElement).width).toBe(24);
  });

  it("hangs a badge over its end corner by an eighth of its height, outside its clip", () => {
    const el = mount(
      '<swell-thumbnail size="large" variant="secondary">O<swell-badge slot="badge" size="small" appearance="filled">2</swell-badge></swell-thumbnail>',
    );
    const badge = el.querySelector("swell-badge") as HTMLElement;
    expect(box(badge).right - box(el).right).toBe(7);
    expect(box(el).top - box(badge).top).toBe(7);
    const rtl = mount(
      '<div dir="rtl"><swell-thumbnail>O<swell-badge slot="badge" size="small">2</swell-badge></swell-thumbnail></div>',
    ).firstElementChild as HTMLElement;
    const flipped = rtl.querySelector("swell-badge") as HTMLElement;
    expect(box(rtl).left - box(flipped).left).toBe(6);
  });

  it("is hidden from screen readers unless the host names it", async () => {
    mount('<swell-thumbnail><img src="" alt=""></swell-thumbnail>');
    expect(
      document.querySelector("swell-thumbnail")?.getAttribute("aria-hidden"),
    ).toBe("true");
    mount('<swell-thumbnail aria-label="Anna Kowalski">AK</swell-thumbnail>');
    await expect
      .element(page.getByRole("img", { name: "Anna Kowalski" }))
      .toBeInTheDocument();
  });
});
