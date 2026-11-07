import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import { mount, probe, tabFromField } from "../../../testing/probe.ts";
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
  for (const node of element.shadowRoot?.querySelectorAll("*") ?? [])
    for (const animation of node.getAnimations()) animation.finish();
}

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
      color("--swell-control-color-border"),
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
    expect(frame.backgroundColor).toBe(WHITE);
    const row = style(express as Element, "row");
    expect([row.paddingLeft, row.paddingTop]).toEqual(["16px", "12px"]);
    settle(standard as Element);
    expect(style(standard as Element, "frame").borderTopColor).toBe(ACCENT);
    expect(style(standard as Element, "check").opacity).toBe("1");
    expect(style(standard as Element, "indicator", "::after").display).toBe(
      "none",
    );
  });

  it("darkens an unchosen option on hover", async () => {
    const [, express] = options(mount(group('appearance="outline"')));
    await userEvent.hover(part(express as Element, "row"));
    settle(express as Element);
    expect(style(express as Element, "frame").borderTopColor).toBe(
      color("--swell-control-color-border"),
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

  it("takes the segmented appearance from the group and the setting", () => {
    const element = mount<SwellRadio>(group('appearance="segmented"'));
    expect(element.matches(":state(segmented)")).toBe(true);
    expect(options(element)[0]?.matches(":state(segmented)")).toBe(true);
    document.body.replaceChildren();
    configure({ components: { radio: { appearance: "segmented" } } });
    const configured = mount<SwellRadio>(group());
    expect(configured.matches(":state(segmented)")).toBe(true);
    expect(options(configured)[1]?.matches(":state(segmented)")).toBe(true);
  });

  it("follows the setting and a later configuration", () => {
    const element = mount<SwellRadio>(group());
    const [, express] = options(element);
    configure({
      components: {
        radio: {
          appearance: "outline",
          padding: "20px",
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
    expect(style(overnight as Element, "frame").opacity).toBe("0.5");
    const [, framed] = options(
      mount(group('value="express" appearance="outline" disabled')),
    );
    expect(style(framed as Element, "frame").opacity).toBe("0.5");
    for (const option of [standard, overnight])
      expect(
        part(option as Element, "row").getBoundingClientRect().height,
      ).toBeGreaterThanOrEqual(24);
  });

  it("takes the hint font from text", () => {
    configure({
      components: {
        text: {
          font: { family: "Georgia", weight: 300, tracking: 0.05, leading: 2 },
          variant: { secondary: { color: { foreground: "#008000" } } },
        },
      },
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
    expect(label.fontSize).toBe(
      color("--swell-control-field-label-font-size", "font-size"),
    );
    expect(label.fontWeight).toBe("600");
    expect(label.color).toBe(
      color("--swell-control-field-label-color-foreground", "color"),
    );
  });
});
