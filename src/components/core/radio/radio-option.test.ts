import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import {
  emulatesForcedColors,
  inForcedColors,
  mount,
  probe,
  tabFromField,
} from "../../../testing/probe.ts";
import type { SwellRadio } from "./radio.ts";
import type { SwellRadioOption } from "./radio-option.ts";
import "./radio.ts";

const ACCENT = "rgb(58, 102, 245)";
const FLAG =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='20' height='14'><rect width='20' height='14' fill='%233a66f5'/></svg>";
const WHITE = "rgb(255, 255, 255)";

const group = (attributes = "") => `
  <swell-radio label="Delivery" value="standard" ${attributes}>
    <swell-radio-option value="standard" hint="5–7 days">Standard<span slot="end">$5.00</span></swell-radio-option>
    <swell-radio-option value="express">Express<span slot="end">$12.00</span></swell-radio-option>
    <swell-radio-option value="overnight" disabled>Overnight</swell-radio-option>
  </swell-radio>`;

const PAYMENT = `
  <swell-radio label="Payment" value="card">
    <swell-radio-option value="card">Card<div slot="details" style="height: 40px">Fields</div></swell-radio-option>
    <swell-radio-option value="paypal">PayPal<div slot="details" style="height: 40px">Redirect</div></swell-radio-option>
    <swell-radio-option value="bank">Bank transfer</swell-radio-option>
  </swell-radio>`;

const options = (element: Element) => [
  ...element.querySelectorAll<SwellRadioOption>("swell-radio-option"),
];
const part = (element: Element, name: string) =>
  element.shadowRoot?.querySelector(`.${name}`) as HTMLElement;
const style = (element: Element, name: string, pseudo?: string) =>
  getComputedStyle(part(element, name), pseudo);
const color = (token: string, property = "border-top-color") =>
  probe(`var(${token})`, property);

/** Finishes every transition inside the option, so its styles show their end values. */
function settle(element: Element) {
  for (const node of [
    element,
    ...(element.shadowRoot?.querySelectorAll("*") ?? []),
  ])
    for (const animation of node.getAnimations()) animation.finish();
}

/** Waits until a frame has rendered, with its `ResizeObserver` notes. */
const frames = () =>
  new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(resolve)),
  );

/** The timing function of the transition of `property` in a computed style. */
function timingOf(style: CSSStyleDeclaration, property: string): string {
  const properties = style.transitionProperty.split(", ");
  const timings = style.transitionTimingFunction.split(/,\s*(?![^(]*\))/);
  return timings[properties.indexOf(property)] ?? "";
}

const SPRING = "cubic-bezier(0.34, 1.56, 0.64, 1)";

afterEach(() => {
  document.body.replaceChildren();
  configure({});
});

describe("swell-radio-option", () => {
  it("draws plain options by default", () => {
    const [standard, express] = options(mount(group()));
    expect(express?.matches(":state(plain)")).toBe(true);
    expect(style(express as Element, "frame").borderTopStyle).toBe("none");
    const indicator = part(
      express as Element,
      "indicator",
    ).getBoundingClientRect();
    expect([indicator.width, indicator.height]).toEqual([20, 20]);
    expect(style(express as Element, "indicator").borderTopLeftRadius).toBe(
      "50%",
    );
    expect(style(express as Element, "indicator").borderTopColor).toBe(
      color("--swell-field-color-border"),
    );
    settle(standard as Element);
    expect(style(standard as Element, "indicator").backgroundColor).toBe(
      ACCENT,
    );
    expect(style(standard as Element, "indicator", "::after").width).toBe(
      "8px",
    );
    expect(
      style(standard as Element, "indicator", "::after").backgroundColor,
    ).toBe(WHITE);
    expect(style(standard as Element, "check").display).toBe("none");
  });

  it("draws outline options from the radio tokens", () => {
    const [standard, express] = options(mount(group('appearance="outline"')));
    expect(express?.matches(":state(outline)")).toBe(true);
    const frame = style(express as Element, "frame");
    expect(parseFloat(frame.borderTopWidth)).toBeGreaterThanOrEqual(1);
    expect(frame.borderTopColor).toBe(color("--swell-color-border"));
    expect(frame.borderTopLeftRadius).toBe("8px");
    expect(getComputedStyle(express as Element).backgroundColor).toBe(WHITE);
    const row = style(express as Element, "row");
    expect([row.paddingLeft, row.paddingTop]).toEqual(["16px", "12px"]);
    settle(standard as Element);
    expect(style(standard as Element, "frame").borderTopColor).toBe(ACCENT);
    expect(style(standard as Element, "check").opacity).toBe("1");
    expect(style(standard as Element, "indicator", "::after").display).toBe(
      "none",
    );
  });

  it("sizes a one-line outline option to its padding", () => {
    const [, express] = options(mount(group('appearance="outline"')));
    expect(part(express as Element, "row").getBoundingClientRect().height).toBe(
      45,
    );
  });

  it("puts 2px between label and hint", () => {
    const [standard] = options(mount(group('appearance="outline"')));
    const gap =
      part(standard as Element, "hint").getBoundingClientRect().top -
      part(standard as Element, "label").getBoundingClientRect().bottom;
    expect(gap).toBeCloseTo(2, 1);
  });

  it("moves at the prototype's pace", () => {
    const [standard] = options(mount(group('appearance="outline"')));
    const durations = (name: string) =>
      style(standard as Element, name).transitionDuration;
    expect(durations("frame")).toBe("0.25s");
    expect(durations("check")).toBe("0.2s, 0.25s");
    expect(durations("details").split(", ")[0]).toBe("0.45s");
  });

  it("pops the check and the dot with the spring", () => {
    const [plain] = options(mount(group()));
    expect(
      timingOf(style(plain as Element, "indicator", "::after"), "transform"),
    ).toBe(SPRING);
    const [outline] = options(mount(group('appearance="outline"')));
    expect(timingOf(style(outline as Element, "check"), "transform")).toBe(
      SPRING,
    );
  });

  it("darkens an unchosen option on hover", async () => {
    const [, express] = options(mount(group('appearance="outline"')));
    await userEvent.hover(part(express as Element, "row"));
    settle(express as Element);
    expect(style(express as Element, "frame").borderTopColor).toBe(
      color("--swell-field-color-border"),
    );
  });

  it("keeps the danger border of an invalid option on hover", async () => {
    const [, express] = options(mount(group('invalid appearance="outline"')));
    await userEvent.hover(part(express as Element, "row"));
    settle(express as Element);
    expect(style(express as Element, "frame").borderTopColor).toBe(
      color("--swell-color-danger"),
    );
  });

  it("puts the start content between the circle and the label", () => {
    for (const appearance of ["plain", "outline"]) {
      for (const position of ["start", "end"] as const) {
        document.body.replaceChildren();
        configure({ components: { radio: { indicator: { position } } } });
        const [card] = options(
          mount(`
            <swell-radio label="Payment" value="card" appearance="${appearance}">
              <swell-radio-option value="card"><img slot="start" src="${FLAG}" alt="" width="20" height="14">Card</swell-radio-option>
            </swell-radio>`),
        );
        const box = (element: Element) => element.getBoundingClientRect();
        const image = box((card as Element).querySelector("img") as Element);
        const label = box(part(card as Element, "label"));
        const circle = box(part(card as Element, "indicator"));
        const where = `${appearance} ${position}`;
        expect(image.width, where).toBe(20);
        expect(image.right, where).toBeLessThanOrEqual(label.left);
        if (position === "start")
          expect(circle.right, where).toBeLessThanOrEqual(image.left);
        else expect(circle.left, where).toBeGreaterThanOrEqual(label.right);
      }
    }
  });

  it("keeps no room for an empty start", () => {
    const [, express] = options(mount(group()));
    const gap =
      part(express as Element, "label").getBoundingClientRect().left -
      part(express as Element, "indicator").getBoundingClientRect().right;
    expect(gap).toBe(8);
  });

  it("takes the segmented appearance from the group's attribute only", () => {
    const element = mount<SwellRadio>(group('appearance="segmented"'));
    expect(element.matches(":state(segmented)")).toBe(true);
    expect(options(element)[0]?.matches(":state(segmented)")).toBe(true);
    document.body.replaceChildren();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    configure({ components: { radio: { appearance: "segmented" } } as never });
    const configured = mount<SwellRadio>(group());
    expect(configured.matches(":state(plain)")).toBe(true);
    expect(options(configured)[1]?.matches(":state(plain)")).toBe(true);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it("follows the setting and a later configuration", () => {
    const element = mount<SwellRadio>(group());
    const [, express] = options(element);
    configure({
      control: { font: { size: "18px" } },
      components: {
        radio: {
          appearance: "outline",
          border: { radius: "12px" },
        },
      },
    });
    expect(express?.matches(":state(outline)")).toBe(true);
    expect(style(express as Element, "row").paddingLeft).toBe("20px");
    expect(style(express as Element, "frame").borderTopLeftRadius).toBe("12px");
    configure({});
    expect(express?.matches(":state(plain)")).toBe(true);
    element.setAttribute("appearance", "outline");
    expect(express?.matches(":state(outline)")).toBe(true);
    configure({ components: { radio: { appearance: "plain" } } });
    expect(express?.matches(":state(outline)")).toBe(true);
  });

  it("moves the circle of mounted options when the setting changes", () => {
    const [, express] = options(mount(group()));
    expect(express?.matches(":state(start)")).toBe(true);
    configure({ components: { radio: { indicator: { position: "end" } } } });
    expect(express?.matches(":state(end)")).toBe(true);
    expect(express?.matches(":state(start)")).toBe(false);
  });

  it("puts the circle at the end with the setting", () => {
    configure({ components: { radio: { indicator: { position: "end" } } } });
    const [, express] = options(mount(group('appearance="outline"')));
    expect(express?.matches(":state(end)")).toBe(true);
    const indicator = part(
      express as Element,
      "indicator",
    ).getBoundingClientRect();
    const end = part(express as Element, "end").getBoundingClientRect();
    expect(indicator.left).toBeGreaterThanOrEqual(end.right);
  });

  it("sizes its circle from the text and radio.circle.growth", () => {
    const [standard] = options(mount(group()));
    const width = () =>
      part(standard as Element, "indicator").getBoundingClientRect().width;
    expect(width()).toBe(20);
    configure({ components: { radio: { circle: { growth: "2px" } } } });
    expect(width()).toBe(16);
  });

  it("fills a circle as an outline field, and draws the dot of a chosen one from radio.color.foreground", () => {
    configure({
      field: { outline: { color: { background: "#101010" } } },
      components: { radio: { color: { foreground: "#202020" } } },
    });
    const [standard, express] = options(mount(group()));
    expect(style(express as Element, "indicator").backgroundColor).toBe(
      "rgb(16, 16, 16)",
    );
    settle(standard as Element);
    expect(
      style(standard as Element, "indicator", "::after").backgroundColor,
    ).toBe("rgb(32, 32, 32)");
  });

  describe("indicator-position", () => {
    it("puts the circle where the group's attribute says, over the setting", () => {
      const [, express] = options(mount(group('indicator-position="end"')));
      expect(express?.matches(":state(end)")).toBe(true);
      configure({ components: { radio: { indicator: { position: "end" } } } });
      const [, other] = options(mount(group('indicator-position="start"')));
      expect(other?.matches(":state(start)")).toBe(true);
    });

    it("keeps both positions on one page", () => {
      const ends = options(mount(group('indicator-position="end"')));
      const starts = options(mount(group()));
      expect(ends.every((option) => option.matches(":state(end)"))).toBe(true);
      expect(starts.every((option) => option.matches(":state(start)"))).toBe(
        true,
      );
    });

    it("ignores an unknown value", () => {
      const [, express] = options(mount(group('indicator-position="middle"')));
      expect(express?.matches(":state(start)")).toBe(true);
    });

    it("moves the circle when the attribute changes", () => {
      const element = mount<SwellRadio>(group());
      const [, express] = options(element);
      element.setAttribute("indicator-position", "end");
      expect(express?.matches(":state(end)")).toBe(true);
      element.removeAttribute("indicator-position");
      expect(express?.matches(":state(start)")).toBe(true);
    });

    it("leaves a segmented group without a circle", () => {
      const [ship] = options(
        mount(group('appearance="segmented" indicator-position="end"')),
      );
      expect(style(ship as Element, "indicator").display).toBe("none");
    });
  });

  it("shows the details of the chosen option only", () => {
    const element = mount<SwellRadio>(PAYMENT);
    const [card, paypal, bank] = options(element);
    const details = (option: Element) => part(option, "details");
    expect(getComputedStyle(details(paypal as Element)).visibility).toBe(
      "hidden",
    );
    expect(details(paypal as Element).getBoundingClientRect().height).toBe(0);
    expect(getComputedStyle(details(card as Element)).visibility).toBe(
      "visible",
    );
    expect(
      details(card as Element).getBoundingClientRect().height,
    ).toBeGreaterThanOrEqual(40);
    element.value = "paypal";
    settle(card as Element);
    settle(paypal as Element);
    expect(getComputedStyle(details(paypal as Element)).visibility).toBe(
      "visible",
    );
    expect(
      details(paypal as Element).getBoundingClientRect().height,
    ).toBeGreaterThanOrEqual(40);
    expect(getComputedStyle(details(card as Element)).visibility).toBe(
      "hidden",
    );
    element.value = "bank";
    expect(getComputedStyle(details(bank as Element)).display).toBe("none");
  });

  it("indents the details from the circle's side in both directions", () => {
    for (const dir of ["ltr", "rtl"]) {
      for (const appearance of ["plain", "outline"]) {
        document.body.replaceChildren();
        const [card] = options(
          mount(
            PAYMENT.replace(
              "<swell-radio ",
              `<swell-radio dir="${dir}" appearance="${appearance}" `,
            ),
          ),
        );
        const content = style(card as Element, "content");
        const [start, end] =
          dir === "ltr"
            ? [content.paddingLeft, content.paddingRight]
            : [content.paddingRight, content.paddingLeft];
        expect(parseFloat(start), `${dir} ${appearance}`).toBeGreaterThan(
          parseFloat(end),
        );
      }
    }
  });

  it("reveals the details without a transition when motion is off", () => {
    configure({
      motion: { duration: { base: "0ms", fast: "0ms", slow: "0ms" } },
    });
    const element = mount<SwellRadio>(PAYMENT);
    element.value = "paypal";
    expect(
      getComputedStyle(part(options(element)[1] as Element, "details"))
        .visibility,
    ).toBe("visible");
  });

  it("draws the options of an invalid group in danger", () => {
    const [, plain] = options(mount(group("invalid")));
    expect(style(plain as Element, "indicator").borderTopColor).toBe(
      color("--swell-color-danger"),
    );
    const [, framed] = options(mount(group('invalid appearance="outline"')));
    expect(style(framed as Element, "frame").borderTopColor).toBe(
      color("--swell-color-danger"),
    );
  });

  it("keeps the focus outline of an invalid group's options, in the danger color", async () => {
    for (const [appearance, name] of [
      ["plain", "indicator"],
      ["outline", "frame"],
      ["segmented", "frame"],
      ["button", "frame"],
    ] as const) {
      document.body.replaceChildren();
      tabFromField();
      const [option] = options(
        mount(group(`invalid appearance="${appearance}"`)),
      );
      await userEvent.tab();
      expect(style(option as Element, name).outlineStyle, appearance).toBe(
        "solid",
      );
      expect(style(option as Element, name).outlineColor, appearance).toBe(
        color("--swell-color-danger", "outline-color"),
      );
    }
  });

  it("shows the focus outline on the circle in plain and on the frame in outline", async () => {
    tabFromField();
    const [plain] = options(mount(group()));
    await userEvent.tab();
    expect(style(plain as Element, "indicator").outlineStyle).toBe("solid");
    expect(style(plain as Element, "indicator").outlineColor).toBe(
      color("--swell-focus-color", "outline-color"),
    );
    document.body.replaceChildren();
    tabFromField();
    const [framed] = options(mount(group('appearance="outline"')));
    await userEvent.tab();
    expect(style(framed as Element, "frame").outlineStyle).toBe("solid");
    expect(style(framed as Element, "indicator").outlineStyle).toBe("none");
  });

  it("fades a disabled option and keeps a 24px target", () => {
    const [standard, , overnight] = options(mount(group()));
    expect(getComputedStyle(overnight as Element).opacity).toBe("0.5");
    const [, framed] = options(
      mount(group('value="express" appearance="outline" disabled')),
    );
    expect(getComputedStyle(framed as Element).opacity).toBe("0.5");
    for (const option of [standard, overnight])
      expect(
        part(option as Element, "row").getBoundingClientRect().height,
      ).toBeGreaterThanOrEqual(24);
  });

  it("takes the hint font from the base font and the quiet color", () => {
    configure({
      font: { family: "Georgia", weight: 300, tracking: 0.05, leading: 2 },
      color: { secondary: { foreground: "#008000" } },
    });
    const element = mount(
      group().replace(
        'label="Delivery"',
        'label="Delivery" hint="Arrives in a box"',
      ),
    );
    for (const hint of [
      style(options(element)[0] as Element, "hint"),
      style(element, "swell-radio-hint"),
    ]) {
      expect(hint.fontFamily).toContain("Georgia");
      expect(hint.fontWeight).toBe("300");
      expect(hint.letterSpacing).toBe("0.65px");
      expect(hint.lineHeight).toBe("26px");
      expect(hint.color).toBe("rgb(0, 128, 0)");
    }
  });

  it("draws the group's label like a field label", () => {
    const label = style(mount(group()), "label");
    expect(label.fontSize).toBe("13px");
    expect(label.fontWeight).toBe("600");
    expect(label.color).toBe(
      color("--swell-field-label-color-foreground", "color"),
    );
  });

  describe("segmented", () => {
    const ICON = `<svg slot="start" aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"><rect width="16" height="16" fill="currentColor"/></svg>`;
    const segmented = (attributes = "") => `
      <swell-radio label="Delivery method" value="ship" appearance="segmented" ${attributes}>
        <swell-radio-option value="ship" hint="2–5 days">${ICON}Shipping<span slot="end">$5</span><div slot="details">Details</div></swell-radio-option>
        <swell-radio-option value="pickup">${ICON}Pickup</swell-radio-option>
      </swell-radio>`;
    const track = (element: Element) => part(element, "options");
    const marker = (element: Element) => part(element, "marker");
    const box = (element: Element) => element.getBoundingClientRect();
    const near = (a: DOMRect, b: DOMRect) =>
      [
        [a.left, b.left],
        [a.top, b.top],
        [a.width, b.width],
        [a.height, b.height],
      ].every(([x = 0, y = 0]) => Math.abs(x - y) < 1);
    const settleGroup = (element: Element) => {
      for (const node of element.shadowRoot?.querySelectorAll("*") ?? [])
        for (const animation of node.getAnimations()) animation.finish();
    };

    it("draws a track as tall as a control, with equal segments", () => {
      const element = mount(segmented());
      const [ship, pickup] = options(element);
      const style = getComputedStyle(track(element));
      expect(box(track(element)).height).toBe(48);
      expect(box(ship as Element).top - box(track(element)).top).toBe(4);
      expect(box(ship as Element).left - box(track(element)).left).toBe(4);
      expect(style.backgroundColor).toBe(
        probe("var(--swell-color-secondary-background)"),
      );
      expect(
        Math.abs(box(ship as Element).width - box(pickup as Element).width),
      ).toBeLessThan(1);
      expect(box(ship as Element).height).toBe(40);
    });

    it("draws its track, marker and text from the radio.segmented tokens", () => {
      configure({
        components: {
          radio: {
            segmented: {
              border: { radius: "4px" },
              track: { growth: "2px" },
              font: { weight: 500 },
              color: {
                border: "#101010",
                ring: "#202020",
                foreground: "#303030",
              },
            },
          },
        },
      });
      const element = mount(segmented());
      const [ship, pickup] = options(element);
      settleGroup(element);
      const trackStyle = getComputedStyle(track(element));
      expect([
        trackStyle.borderTopWidth,
        trackStyle.borderTopColor,
        trackStyle.borderTopLeftRadius,
      ]).toEqual(["1px", "rgb(16, 16, 16)", "6px"]);
      const markerStyle = getComputedStyle(marker(element));
      expect(markerStyle.borderTopLeftRadius).toBe("4px");
      expect(markerStyle.boxShadow).toContain(
        "rgb(32, 32, 32) 0px 0px 0px 1px",
      );
      expect(near(box(marker(element)), box(ship as Element))).toBe(true);
      settle(pickup as Element);
      expect(style(pickup as Element, "radio").color).toBe("rgb(48, 48, 48)");
      expect(style(pickup as Element, "label").fontWeight).toBe("500");
    });

    it("is as wide as its widest option needs with radio.segmented.width at fit, its columns still equal", () => {
      configure({ components: { radio: { segmented: { width: "fit" } } } });
      const element = mount<HTMLElement>(segmented());
      element.style.width = "800px";
      const [ship, pickup] = options(element);
      expect(element.matches(":state(fit)")).toBe(true);
      expect(box(track(element)).width).toBeLessThan(400);
      expect(
        Math.abs(box(ship as Element).width - box(pickup as Element).width),
      ).toBeLessThan(1);
      expect(near(box(marker(element)), box(ship as Element))).toBe(true);
    });

    it("puts the marker under the checked option and moves it on a choice", async () => {
      const element = mount(segmented());
      const [ship, pickup] = options(element);
      expect(near(box(marker(element)), box(ship as Element))).toBe(true);
      expect(marker(element).getAnimations()).toHaveLength(0);
      const later = mount(
        segmented().replace(
          'value="ship" appearance',
          'value="pickup" appearance',
        ),
      );
      expect(near(box(marker(later)), box(options(later)[1] as Element))).toBe(
        true,
      );
      expect(marker(later).getAnimations()).toHaveLength(0);
      await userEvent.click(part(pickup as Element, "row"));
      settleGroup(element);
      expect(near(box(marker(element)), box(pickup as Element))).toBe(true);
    });

    it("draws the marker and the text from the tokens", () => {
      configure({
        border: { radius: "6px" },
        components: {
          radio: {
            color: { background: "#fafafa", shadow: "#112233" },
            border: { radius: "12px" },
          },
        },
      });
      const element = mount(segmented());
      const [ship, pickup] = options(element);
      const mark = getComputedStyle(marker(element));
      expect(mark.backgroundColor).toBe("rgb(250, 250, 250)");
      expect(mark.boxShadow).toContain("rgb(17, 34, 51)");
      expect(mark.borderTopLeftRadius).toBe("6px");
      expect(getComputedStyle(track(element)).borderTopLeftRadius).toBe("10px");
      expect(style(ship as Element, "frame").borderTopLeftRadius).toBe("6px");
      expect(style(ship as Element, "label").color).toBe(
        probe("var(--swell-color-foreground)", "color"),
      );
      expect(style(pickup as Element, "label").color).toBe(
        probe("var(--swell-color-secondary-foreground)", "color"),
      );
      expect(style(pickup as Element, "label").fontWeight).toBe("600");
    });

    it("centers the start and the label and hides the circle, hint, end and details", () => {
      const [ship] = options(mount(segmented()));
      for (const name of ["indicator", "hint", "end", "details"])
        expect(style(ship as Element, name).display, name).toBe("none");
      const icon = box((ship as Element).querySelector("svg") as Element);
      const label = box(part(ship as Element, "label"));
      expect(Math.abs(label.left - icon.right - 8)).toBeLessThan(1);
      const middle = (icon.left + label.right) / 2;
      const segment = box(ship as Element);
      expect(
        Math.abs(middle - (segment.left + segment.right) / 2),
      ).toBeLessThan(1);
    });

    it("outlines the focused segment inside", async () => {
      tabFromField();
      const [ship] = options(mount(segmented()));
      await userEvent.tab();
      expect(style(ship as Element, "frame").outlineStyle).toBe("solid");
      expect(style(ship as Element, "frame").outlineOffset).toBe("-2px");
      expect(style(ship as Element, "frame").outlineColor).toBe(
        color("--swell-focus-color", "outline-color"),
      );
      configure({ focus: { width: "3px" } });
      expect(style(ship as Element, "frame").outlineOffset).toBe("-3px");
    });

    it("draws the edge of an invalid group's track in danger, at its outer edge", () => {
      const element = mount(segmented("invalid"));
      const style = getComputedStyle(track(element));
      expect([style.borderTopWidth, style.borderTopColor]).toEqual([
        "1px",
        color("--swell-color-danger"),
      ]);
      expect(style.boxShadow).toBe("none");
    });

    it("fades a disabled segment", () => {
      const [, pickup] = options(
        mount(segmented().replace('value="pickup"', 'value="pickup" disabled')),
      );
      expect(getComputedStyle(pickup as Element).opacity).toBe("0.5");
    });

    it("fades the marker of a disabled group", () => {
      const element = mount(segmented("disabled"));
      expect(getComputedStyle(marker(element)).opacity).toBe("0.5");
    });

    it("follows the checked option when its width changes", async () => {
      const holder = mount<HTMLElement>(
        `<div style="width: 400px">${segmented().replace('value="ship" appearance', 'value="pickup" appearance')}</div>`,
      );
      const element = holder.firstElementChild as Element;
      holder.style.width = "300px";
      await frames();
      settleGroup(element);
      expect(
        near(box(marker(element)), box(options(element)[1] as Element)),
      ).toBe(true);
    });

    it("places the marker once a hidden group is shown", async () => {
      const holder = mount<HTMLElement>(
        `<div style="display: none">${segmented().replace('value="ship" appearance', 'value="pickup" appearance')}</div>`,
      );
      const element = holder.firstElementChild as Element;
      holder.style.display = "block";
      await frames();
      expect(
        near(box(marker(element)), box(options(element)[1] as Element)),
      ).toBe(true);
    });

    it("puts the marker under the checked option right to left", () => {
      const element = mount(
        segmented('dir="rtl"').replace(
          'value="ship" appearance',
          'value="pickup" appearance',
        ),
      );
      const [ship, pickup] = options(element);
      expect(box(ship as Element).left).toBeGreaterThan(
        box(pickup as Element).left,
      );
      expect(near(box(marker(element)), box(pickup as Element))).toBe(true);
    });

    it("brings the circles, hints and details back when the group leaves segmented", () => {
      const element = mount(segmented());
      const [ship] = options(element);
      element.removeAttribute("appearance");
      expect(style(ship as Element, "indicator").display).not.toBe("none");
      expect(style(ship as Element, "hint").display).not.toBe("none");
      expect(style(ship as Element, "details").display).not.toBe("none");
      expect(getComputedStyle(track(element)).backgroundColor).toBe(
        "rgba(0, 0, 0, 0)",
      );
      expect(getComputedStyle(marker(element)).display).toBe("none");
    });

    it("draws the marker's ring in the control border, at 3:1", () => {
      const element = mount(segmented());
      expect(getComputedStyle(marker(element)).boxShadow).toContain(
        color("--swell-field-color-border"),
      );
    });

    it("slides the marker to a new choice", async () => {
      const element = mount(segmented());
      await userEvent.click(part(options(element)[1] as Element, "row"));
      expect(marker(element).getAnimations().length).toBeGreaterThan(0);
    });

    it("hides the marker while nothing is checked", () => {
      const element = mount(segmented().replace('value="ship" ', ""));
      expect(getComputedStyle(marker(element)).display).toBe("none");
    });

    it("keeps the marker inside the track with a right-to-left CSS direction", () => {
      const element = mount(
        segmented()
          .replace('value="ship" appearance', 'value="pickup" appearance')
          .replace("<swell-radio ", '<swell-radio style="direction: rtl" '),
      );
      expect(
        near(box(marker(element)), box(options(element)[1] as Element)),
      ).toBe(true);
    });

    it("fades the marker under a disabled checked option", () => {
      const element = mount(
        segmented()
          .replace('value="ship" appearance', 'value="pickup" appearance')
          .replace('value="pickup">', 'value="pickup" disabled>'),
      );
      expect(getComputedStyle(marker(element)).opacity).toBe("0.5");
    });

    it("leaves a hidden option out of the track and the keys", async () => {
      const element = mount<SwellRadio>(`
        <swell-radio label="Delivery method" value="ship" appearance="segmented">
          <swell-radio-option value="ship">Shipping</swell-radio-option>
          <swell-radio-option value="pickup" hidden>Pickup</swell-radio-option>
          <swell-radio-option value="locker">Locker</swell-radio-option>
        </swell-radio>`);
      const [ship, pickup, locker] = options(element);
      expect(box(pickup as Element).width).toBe(0);
      expect(
        Math.abs(box(ship as Element).width - box(locker as Element).width),
      ).toBeLessThan(1);
      expect(near(box(marker(element)), box(ship as Element))).toBe(true);
      (ship as SwellRadioOption).focus();
      await userEvent.keyboard("{ArrowRight}");
      expect(element.value).toBe("locker");
    });

    it("moves the marker at once with motion off", async () => {
      configure({
        motion: { duration: { base: "0ms", fast: "0ms", slow: "0ms" } },
      });
      const element = mount(segmented());
      const [, pickup] = options(element);
      await userEvent.click(part(pickup as Element, "row"));
      expect(near(box(marker(element)), box(pickup as Element))).toBe(true);
    });
  });

  describe("button", () => {
    const ICON = `<svg slot="start" aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"><rect width="16" height="16" fill="currentColor"/></svg>`;
    const buttons = (attributes = "", width = 288) => `
      <div style="width: ${width}px">
        <swell-radio aria-label="Language" value="en" appearance="button" ${attributes}>
          <swell-radio-option value="en" hint="Default">English<span slot="end">EN</span><div slot="details">Details</div></swell-radio-option>
          <swell-radio-option value="de">${ICON}Deutsch</swell-radio-option>
          <swell-radio-option value="ru">Русский</swell-radio-option>
        </swell-radio>
      </div>`;
    const sizes = (count: number) => `
      <div style="width: 288px">
        <swell-radio aria-label="Size" value="1" appearance="button">
          ${Array.from({ length: count }, (_, i) => `<swell-radio-option value="${i + 1}">${i + 1}</swell-radio-option>`).join("")}
        </swell-radio>
      </div>`;
    const groupOf = (html: string) =>
      mount(html).querySelector("swell-radio") as SwellRadio;
    const box = (element: Element) => element.getBoundingClientRect();

    it("takes the button appearance from the group's attribute only", () => {
      const element = groupOf(buttons());
      expect(element.matches(":state(button)")).toBe(true);
      expect(options(element)[0]?.matches(":state(button)")).toBe(true);
      document.body.replaceChildren();
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      configure({ components: { radio: { appearance: "button" } } as never });
      const configured = mount<SwellRadio>(group());
      expect(configured.matches(":state(plain)")).toBe(true);
      expect(warn).toHaveBeenCalled();
      warn.mockRestore();
    });

    it("splits the row into equal columns 6px apart, and wraps many options", () => {
      const [en, de, ru] = options(groupOf(buttons()));
      const [a, b, c] = [en, de, ru].map((option) => box(option as Element));
      expect([a?.width, b?.width, c?.width]).toEqual([92, 92, 92]);
      expect((b?.left ?? 0) - (a?.right ?? 0)).toBe(6);
      expect(a?.height).toBe(36);
      const many = options(groupOf(sizes(7)));
      const tops = new Set(many.map((option) => box(option).top));
      expect(tops.size).toBe(2);
      for (const option of many)
        expect(box(option).width).toBeGreaterThanOrEqual(64);
    });

    it("draws each option as a button: a 1px frame, the control's corners, a centered 13px label", () => {
      configure({
        border: { radius: "6px" },
        components: { radio: { color: { background: "#fafafa" } } },
      });
      const [, de] = options(groupOf(buttons()));
      const frame = style(de as Element, "frame");
      expect(frame.borderTopWidth).toBe("1px");
      expect(frame.borderTopColor).toBe(color("--swell-color-border"));
      expect(frame.borderTopLeftRadius).toBe("6px");
      expect(getComputedStyle(de as Element).backgroundColor).toBe(
        "rgb(250, 250, 250)",
      );
      const label = style(de as Element, "label");
      expect([label.fontSize, label.fontWeight]).toEqual(["13px", "500"]);
      const text = box(part(de as Element, "radio"));
      const option = box(de as Element);
      expect(
        Math.abs(
          (text.left + text.right) / 2 - (option.left + option.right) / 2,
        ),
      ).toBeLessThan(1);
    });

    it("shows its start and hides the circle, hint, end and details", () => {
      const [en, de] = options(groupOf(buttons()));
      for (const name of ["indicator", "hint", "end", "details"])
        expect(style(en as Element, name).display, name).toBe("none");
      expect(style(de as Element, "start").display).toBe("flex");
    });

    it("marks the chosen option with an accent border and ring, the checked fill and weight 700", () => {
      const [en, de] = options(groupOf(buttons()));
      settle(en as Element);
      const frame = style(en as Element, "frame");
      expect(frame.borderTopColor).toBe(ACCENT);
      expect(frame.boxShadow).toContain(ACCENT);
      expect(frame.boxShadow).toContain("inset");
      expect(getComputedStyle(en as Element).backgroundColor).toBe(
        probe("#f1f4fe"),
      );
      configure({
        components: {
          radio: { checked: { color: { background: "#112233" } } },
        },
      });
      settle(en as Element);
      expect(getComputedStyle(en as Element).backgroundColor).toBe(
        "rgb(17, 34, 51)",
      );
      expect(style(en as Element, "label").fontWeight).toBe("700");
      expect(style(de as Element, "frame").boxShadow).toBe("none");
    });

    it("moves the choice with the arrows from one tab stop", async () => {
      tabFromField();
      const element = groupOf(buttons());
      const next = mount<HTMLInputElement>('<input aria-label="After">');
      const [en, de] = options(element);
      await userEvent.tab();
      expect(document.activeElement).toBe(en);
      expect(style(en as Element, "frame").outlineStyle).toBe("solid");
      await userEvent.keyboard("{ArrowRight}");
      expect(element.value).toBe("de");
      expect(document.activeElement).toBe(de);
      await userEvent.tab();
      expect(document.activeElement).toBe(next);
    });

    it("darkens the frame under the pointer, as an outline option", async () => {
      const [, de] = options(groupOf(buttons()));
      await userEvent.hover(part(de as Element, "row"));
      settle(de as Element);
      expect(style(de as Element, "frame").borderTopColor).toBe(
        color("--swell-field-color-border"),
      );
    });

    it("draws an invalid group's frames in danger and fades a disabled option", () => {
      const [, de] = options(groupOf(buttons("invalid")));
      expect(style(de as Element, "frame").borderTopColor).toBe(
        color("--swell-color-danger"),
      );
      const [, , ru] = options(
        groupOf(buttons().replace('value="ru"', 'value="ru" disabled')),
      );
      expect(getComputedStyle(ru as Element).opacity).toBe("0.5");
    });

    it("runs from the end in RTL", () => {
      const [en, de] = options(groupOf(buttons('dir="rtl"')));
      expect(box(en as Element).left).toBeGreaterThan(box(de as Element).left);
    });
  });

  describe("sizes", () => {
    const box = (element: Element) => element.getBoundingClientRect();
    const of = (appearance: string, size: string) =>
      mount(`
        <swell-radio label="Delivery" hint="Arrives in a box" value="standard" appearance="${appearance}" size="${size}">
          <swell-radio-option value="standard" hint="5–7 days">Standard</swell-radio-option>
          <swell-radio-option value="express">Express</swell-radio-option>
        </swell-radio>`);

    it.each([
      ["xsmall", 12, 18, 7, 6, 12],
      ["medium", 14, 20, 8, 8, 13],
      ["xlarge", 18, 24, 10, 12, 17],
    ])(
      "gives plain options the group's size %s: a %spx label, a %spx circle with a %spx dot %spx from it, %spx hints",
      (size, text, circle, dot, gap, hint) => {
        const element = of("plain", size);
        const [standard] = options(element) as [SwellRadioOption];
        settle(standard);
        const label = part(standard, "label");
        const labelStyle = getComputedStyle(label);
        expect(labelStyle.fontSize).toBe(`${text}px`);
        const ring = box(part(standard, "indicator"));
        expect([ring.width, ring.height]).toEqual([circle, circle]);
        expect(style(standard, "indicator", "::after").width).toBe(`${dot}px`);
        expect(box(label).left - ring.right).toBeCloseTo(gap, 1);
        // The circle sits on the middle of the label's first line.
        expect(
          box(label).top + parseFloat(labelStyle.lineHeight) / 2,
        ).toBeCloseTo((ring.top + ring.bottom) / 2, 1);
        expect(box(part(standard, "row")).height).toBeGreaterThanOrEqual(24);
        expect(style(standard, "hint").fontSize).toBe(`${hint}px`);
        expect(style(element, "label").fontSize).toBe(`${hint}px`);
        expect(style(element, "swell-radio-hint").fontSize).toBe(`${hint}px`);
      },
    );

    it("keeps the circle on the middle of the first line under a tall line height", () => {
      configure({ font: { leading: 2 } });
      const [standard] = options(of("plain", "xlarge")) as [SwellRadioOption];
      const label = part(standard, "label");
      const ring = box(part(standard, "indicator"));
      expect(
        box(label).top + parseFloat(getComputedStyle(label).lineHeight) / 2,
      ).toBeCloseTo((ring.top + ring.bottom) / 2, 1);
    });

    it.each([
      ["xsmall", 10, 14],
      ["medium", 12, 16],
      ["xlarge", 16, 20],
    ])(
      "pads outline cards of size %s by the rule: %spx above and between circle and text, %spx at the sides",
      (size, block, inline) => {
        const [, express] = options(of("outline", size)) as [
          SwellRadioOption,
          SwellRadioOption,
        ];
        const row = style(express, "row");
        expect([row.paddingTop, row.paddingLeft]).toEqual([
          `${block}px`,
          `${inline}px`,
        ]);
        expect(
          box(part(express, "label")).left -
            box(part(express, "indicator")).right,
        ).toBeCloseTo(block, 1);
        expect(style(express, "check").width).toBe(`${block}px`);
      },
    );

    it.each([
      ["xsmall", 24, 12],
      ["medium", 36, 13],
      ["xlarge", 52, 17],
    ])(
      "draws button options of size %s %spx high with a %spx label",
      (size, height, text) => {
        const [en] = options(of("button", size)) as [SwellRadioOption];
        expect(box(en).height).toBe(height);
        expect(style(en, "label").fontSize).toBe(`${text}px`);
      },
    );

    it.each([
      ["xsmall", 32, 12],
      ["medium", 48, 14],
      ["xlarge", 64, 18],
    ])(
      "draws a segmented track of size %s %spx high with a %spx label",
      (size, height, text) => {
        const element = of("segmented", size);
        expect(box(part(element, "options")).height).toBe(height);
        expect(style(options(element)[0] as Element, "label").fontSize).toBe(
          `${text}px`,
        );
      },
    );
  });

  it("clips its details above its bottom padding while they close, so a field never enters it or crosses the border", () => {
    const group = mount(
      '<swell-radio value="card" appearance="outline"><swell-radio-option value="card">Card<div slot="details" style="height: 48px"></div></swell-radio-option><swell-radio-option value="paypal">PayPal</swell-radio-option></swell-radio>',
    );
    const option = group.querySelector("swell-radio-option") as HTMLElement;
    const root = option.shadowRoot as ShadowRoot;
    const frame = root.querySelector(".frame") as Element;
    const clip = root.querySelector(".details > div") as Element;
    expect(getComputedStyle(frame).overflow).toBe("clip");
    const border = parseFloat(getComputedStyle(frame).borderBottomWidth);
    // The clip reaches below the content by the room of a focus ring: its negative margin.
    const ring = -parseFloat(getComputedStyle(clip).marginBottom);
    const bottomRoom = () =>
      frame.getBoundingClientRect().bottom -
      border -
      clip.getBoundingClientRect().bottom;
    // Open: the padding below the content lies outside the clip, which keeps only the room of a focus ring.
    expect(bottomRoom()).toBeCloseTo(16 - ring, 0);
    (group as HTMLElement & { value: string }).value = "paypal";
    const animations = root.getAnimations();
    for (const animation of animations) animation.pause();
    for (const t of [0.25, 0.5, 0.75]) {
      for (const animation of animations)
        animation.currentTime =
          Number(animation.effect?.getTiming().duration) * t;
      const padding = parseFloat(
        getComputedStyle(root.querySelector(".details") as Element)
          .paddingBottom,
      );
      expect(padding).toBeGreaterThan(0);
      // The clip ends above the padding, give or take a ring's room: its own least height can keep it higher still.
      expect(bottomRoom()).toBeGreaterThanOrEqual(padding - ring - 0.5);
    }
  });

  describe("details of no height", () => {
    /** An iframe that draws nothing, as Swell Checkout collapses it: 1px high, its room taken back by a negative margin. */
    const EMPTY_FRAME =
      '<div style="margin-bottom: -1px"><div class="pixel" style="height: 1px"></div></div>';
    /** The room of details with content: the padding of each appearance. */
    const ROOM = { plain: 8, outline: 16 };
    const chosen = (appearance: string, details?: string) =>
      options(
        mount(
          `<swell-radio label="Delivery" value="ship" appearance="${appearance}"><swell-radio-option value="ship">Ship${details === undefined ? "" : `<div slot="details">${details}</div>`}</swell-radio-option></swell-radio>`,
        ),
      )[0] as SwellRadioOption;
    const height = (element: Element) => element.getBoundingClientRect().height;

    it("measures a chosen option as one without details while they stay laid out", async () => {
      for (const appearance of ["plain", "outline"]) {
        for (const details of ["", EMPTY_FRAME]) {
          document.body.replaceChildren();
          const bare = chosen(appearance);
          const option = chosen(appearance, details);
          await frames();
          const where = `${appearance} ${details ? "empty frame" : "empty div"}`;
          expect(option.matches(":state(details-empty)"), where).toBe(true);
          expect(style(option, "details").display, where).toBe("grid");
          expect(style(option, "details").visibility, where).toBe("visible");
          // Unsettled: the room goes without a transition.
          expect(height(option), where).toBe(height(bare));
        }
      }
    });

    it("keeps the room of details while their content has height, 1px too", async () => {
      for (const appearance of ["plain", "outline"] as const) {
        document.body.replaceChildren();
        const bare = chosen(appearance);
        const option = chosen(appearance, "<div></div>");
        const content = option.querySelector("[slot=details] > div");
        for (const size of [0, 40, 0, 1]) {
          (content as HTMLElement).style.height = `${size}px`;
          await frames();
          settle(option);
          const where = `${appearance} ${size}px`;
          expect(option.matches(":state(details-empty)"), where).toBe(
            size === 0,
          );
          expect(height(option), where).toBeCloseTo(
            height(bare) + (size === 0 ? 0 : size + ROOM[appearance]),
            1,
          );
        }
      }
    });

    it("works without ResizeObserver, as in jsdom, and leaves the state off", async () => {
      vi.stubGlobal("ResizeObserver", undefined);
      try {
        const option = chosen("outline", "");
        await frames();
        expect(option.checked).toBe(true);
        expect(option.matches(":state(details-empty)")).toBe(false);
        option.remove();
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it("keeps the pixel of an iframe that draws nothing in view", async () => {
      for (const appearance of ["plain", "outline"]) {
        document.body.replaceChildren();
        const option = chosen(appearance, EMPTY_FRAME);
        await frames();
        const pixel = option.querySelector(".pixel") as Element;
        const { left, right, top } = pixel.getBoundingClientRect();
        expect(
          document.elementFromPoint((left + right) / 2, top + 0.5),
          appearance,
        ).toBe(pixel);
      }
    });
  });

  it.skipIf(!emulatesForcedColors)(
    "draws the label of the chosen segmented option in the highlight text color, without a backplate",
    () =>
      inForcedColors(async () => {
        tabFromField();
        const group = mount(
          '<swell-radio value="ship" appearance="segmented" aria-label="Method"><swell-radio-option value="ship">Ship</swell-radio-option><swell-radio-option value="pickup">Pickup</swell-radio-option></swell-radio>',
        );
        await userEvent.tab();
        const root = group.querySelector("swell-radio-option")
          ?.shadowRoot as ShadowRoot;
        const chosen = root.querySelector(".radio") as Element;
        const style = getComputedStyle(chosen);
        expect(style.forcedColorAdjust).toBe("none");
        expect(style.color).toBe(probe("HighlightText", "color"));
        expect(style.transitionDuration).toBe("0s");
        // The focus ring sits on the highlight, so it takes the highlight's text color.
        expect(
          getComputedStyle(root.querySelector(".frame") as Element)
            .outlineColor,
        ).toBe(probe("HighlightText", "color"));
        await userEvent.hover(
          group.querySelector("swell-radio-option") as Element,
        );
        for (const animation of chosen.getAnimations()) animation.finish();
        expect(getComputedStyle(chosen).color).toBe(
          probe("HighlightText", "color"),
        );
      }),
  );
});
