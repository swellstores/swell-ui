import { afterEach, describe, expect, it, vi } from "vitest";
import { configSheet, configure, getConfig } from "../../../runtime/config.ts";
import { mount } from "../../../testing/probe.ts";
import "../button/button.ts";
import "../input/input.ts";
import "../link/link.ts";
import "../status/status.ts";
import "../text/text.ts";
import "./ui.ts";

const AREA = "summary";

afterEach(() => {
  configure({});
  configure(undefined, AREA);
  configure(undefined, "other");
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

/** The color `value` takes on an element inside `parent`. */
function color(parent: Element, value: string): string {
  const probe = document.createElement("span");
  probe.style.color = value;
  parent.append(probe);
  const result = getComputedStyle(probe).color;
  probe.remove();
  return result;
}

const area = (id = AREA) =>
  mount(`<swell-ui config="${id}"><div class="inside"></div></swell-ui>`)
    .firstElementChild as HTMLElement;

describe("swell-ui", () => {
  it("gives its content the values of its configuration and leaves the rest of the page alone", () => {
    configure({ color: { accent: "#112233" } }, AREA);
    const inside = area();
    const outside = mount("<div></div>");
    expect(color(inside, "var(--swell-color-accent)")).toBe("rgb(17, 34, 51)");
    expect(color(outside, "var(--swell-color-accent)")).toBe(
      "rgb(58, 102, 245)",
    );
  });

  it("takes from the page what its configuration leaves out", () => {
    configure({ color: { danger: "#aa0000" } });
    configure({ color: { accent: "#112233" } }, AREA);
    expect(color(area(), "var(--swell-color-danger)")).toBe("rgb(170, 0, 0)");
  });

  it("lets the tokens that reference others follow its values", () => {
    configure({ color: { accent: "#112233", foreground: "#445566" } }, AREA);
    const inside = area();
    expect(color(inside, "var(--swell-focus-color)")).toBe("rgb(17, 34, 51)");
    expect(color(inside, "var(--swell-field-color-foreground)")).toBe(
      "rgb(68, 85, 102)",
    );
  });

  it("keeps a value the page gave a referencing token", () => {
    configure({ focus: { color: "#abcdef" } });
    configure({ color: { accent: "#112233" } }, AREA);
    expect(color(area(), "var(--swell-focus-color)")).toBe(
      "rgb(171, 205, 239)",
    );
  });

  it("draws the components inside it in its values", () => {
    configure({ color: { accent: "#112233", background: "#fafafa" } }, AREA);
    const button = document.createElement("swell-button");
    button.textContent = "Apply";
    area().append(button);
    const style = getComputedStyle(button);
    expect(style.backgroundColor).toBe("rgb(17, 34, 51)");
    expect(style.color).toBe("rgb(250, 250, 250)");
  });

  it("draws text, links, fields and messages inside it in its values too", () => {
    configure(
      {
        color: {
          foreground: "#223344",
          accent: "#112233",
        },
        field: { color: { border: "#556677" } },
      },
      AREA,
    );
    const inside = area();
    inside.innerHTML =
      '<swell-text>Order</swell-text><swell-link href="#">Policy</swell-link><swell-input label="Code"></swell-input><swell-status>Note</swell-status>';
    expect(
      getComputedStyle(inside.querySelector("swell-text") as Element).color,
    ).toBe("rgb(34, 51, 68)");
    const anchor = inside
      .querySelector("swell-link")
      ?.shadowRoot?.querySelector("a") as Element;
    expect(getComputedStyle(anchor).color).toBe("rgb(17, 34, 51)");
    const frame = inside
      .querySelector("swell-input")
      ?.shadowRoot?.querySelector('[part="frame"]') as Element;
    expect(getComputedStyle(frame).borderTopColor).toBe("rgb(85, 102, 119)");
  });

  it("takes an id that isn't a CSS word", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    configure({ color: { accent: "#112233" } }, '1 "a"');
    const inside = mount(`<swell-ui config='1 "a"'><div></div></swell-ui>`)
      .firstElementChild as HTMLElement;
    expect(color(inside, "var(--swell-color-accent)")).toBe("rgb(17, 34, 51)");
    configure(undefined, '1 "a"');
  });

  it("sets the color scheme of its theme", () => {
    configure({ theme: "dark" });
    configure(
      {
        theme: "light",
        color: { background: { light: "#e7d7bc", dark: "#000000" } },
      },
      AREA,
    );
    const inside = area();
    expect(getComputedStyle(inside).colorScheme).toBe("light");
    expect(color(inside, "var(--swell-color-background)")).toBe(
      "rgb(231, 215, 188)",
    );
    expect(getComputedStyle(document.documentElement).colorScheme).toBe("dark");
  });

  it("applies a configuration registered later or an id set later, and drops a removed one", () => {
    const inside = area("other");
    const host = inside.parentElement as HTMLElement;
    configure({ color: { accent: "#112233" } }, AREA);
    expect(color(inside, "var(--swell-color-accent)")).toBe(
      "rgb(58, 102, 245)",
    );
    host.setAttribute("config", AREA);
    expect(color(inside, "var(--swell-color-accent)")).toBe("rgb(17, 34, 51)");
    configure(undefined, AREA);
    expect(color(inside, "var(--swell-color-accent)")).toBe(
      "rgb(58, 102, 245)",
    );
  });

  it("replaces an area's configuration on each call and keeps the page's", () => {
    configure({ color: { danger: "#aa0000" } });
    configure({ color: { accent: "#112233" } }, AREA);
    configure({ color: { border: "#998877" } }, AREA);
    const inside = area();
    expect(color(inside, "var(--swell-color-accent)")).toBe(
      "rgb(58, 102, 245)",
    );
    expect(color(inside, "var(--swell-color-border)")).toBe(
      "rgb(153, 136, 119)",
    );
    expect(color(inside, "var(--swell-color-danger)")).toBe("rgb(170, 0, 0)");
  });

  it("keeps the areas' configurations when the page's is replaced or restored", () => {
    configure({ color: { accent: "#112233" } }, AREA);
    configure({ color: { danger: "#aa0000" } });
    configure();
    expect(color(area(), "var(--swell-color-accent)")).toBe("rgb(17, 34, 51)");
    expect(getConfig(AREA)).toEqual({ color: { accent: "#112233" } });
  });

  it("reports the settings of an area and skips them, keeping its tokens", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    configure(
      { color: { accent: "#112233" }, field: { appearance: "filled" } },
      AREA,
    );
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("field.appearance"),
    );
    expect(getConfig(AREA)).toEqual({ color: { accent: "#112233" } });
  });

  it("reports an id that is not a word and changes nothing", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const before = getConfig();
    configure({ color: { accent: "#112233" } }, "");
    configure({ color: { accent: "#112233" } }, 5 as unknown as string);
    expect(warn).toHaveBeenCalledTimes(2);
    expect(getConfig()).toEqual(before);
  });

  it("returns an area's applied configuration from getConfig, and the page's without an id", () => {
    configure({ color: { danger: "#aa0000" } });
    configure({ theme: "light", color: { accent: "#112233" } }, AREA);
    expect(getConfig(AREA)).toEqual({
      theme: "light",
      color: { accent: "#112233" },
    });
    expect(getConfig().color).toEqual({ danger: "#aa0000" });
    expect(getConfig("missing")).toEqual({});
  });

  it("draws a variant its configuration defines inside it", () => {
    configure(
      {
        color: {
          promo: {
            background: "#ff5a00",
            foreground: "#112233",
            border: "#ff5a00",
            accent: "#ff5a00",
          },
        },
      },
      AREA,
    );
    const inside = area();
    inside.innerHTML =
      '<swell-button variant="promo" appearance="filled">Get 25% off</swell-button>';
    const button = inside.firstElementChild as Element;
    expect(getComputedStyle(button).backgroundColor).toBe("rgb(255, 90, 0)");
    expect(getComputedStyle(button).color).toBe("rgb(17, 34, 51)");
    const outside = mount(
      '<swell-button variant="promo" appearance="filled">Get 25% off</swell-button>',
    );
    const primary = mount(
      '<swell-button appearance="filled">Get 25% off</swell-button>',
    );
    for (const property of [
      "backgroundColor",
      "color",
      "borderTopColor",
    ] as const)
      expect(getComputedStyle(outside)[property]).toBe(
        getComputedStyle(primary)[property],
      );
  });

  it("keeps the layout of its content and hides it with hidden", () => {
    const inside = area();
    const host = inside.parentElement as HTMLElement;
    expect(getComputedStyle(host).display).toBe("contents");
    host.hidden = true;
    expect(getComputedStyle(host).display).toBe("none");
  });

  it("works inside a shadow root", () => {
    configure({ color: { accent: "#112233" } }, AREA);
    const shadow = mount("<div></div>").attachShadow({ mode: "open" });
    shadow.innerHTML = `<swell-ui config="${AREA}"><div></div></swell-ui>`;
    const inside = shadow.querySelector("div") as HTMLElement;
    expect(color(inside, "var(--swell-color-accent)")).toBe("rgb(17, 34, 51)");
  });

  it("stops motion inside areas under reduced motion", () => {
    const media = [...configSheet.cssRules].find(
      (rule): rule is CSSMediaRule =>
        rule instanceof CSSMediaRule &&
        rule.conditionText.includes("prefers-reduced-motion"),
    );
    const selector = (media?.cssRules[0] as CSSStyleRule).selectorText;
    expect(selector).toContain("swell-ui");
  });
});
