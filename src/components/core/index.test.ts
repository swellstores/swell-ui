import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import manifest from "../../../custom-elements.json";
import {
  configure,
  getConfig,
  onChange,
  setTheme,
  version,
} from "../../runtime/config.ts";
import { probe } from "../../testing/probe.ts";
import * as core from "./index.ts";

interface Manifest {
  modules: { declarations?: { tagName?: string }[] }[];
}

/** Every element of the core bundle, from the manifest, so a new component is checked too. */
const TAGS = (manifest as unknown as Manifest).modules
  .flatMap((module) => module.declarations ?? [])
  .flatMap(({ tagName }) => (tagName?.startsWith("swell-") ? [tagName] : []));

beforeAll(() => core.load(TAGS));
afterEach(() => document.body.replaceChildren());

/** Every element in `root` and in the shadow roots inside it. */
const deep = (root: ParentNode): Element[] =>
  [...root.querySelectorAll("*")].flatMap((element) => [
    element,
    ...(element.shadowRoot ? deep(element.shadowRoot) : []),
  ]);

describe("the core bundle", () => {
  it("sets the SwellUI global for inline scripts", () => {
    expect(globalThis.SwellUI).toEqual({
      configure,
      setTheme,
      getConfig,
      onChange,
      version,
      load: core.load,
      ready: core.ready,
    });
  });

  it("loads a kit element added to the page", async () => {
    document.body.insertAdjacentHTML(
      "beforeend",
      "<div><swell-text>Total</swell-text></div>",
    );
    await core.ready(["swell-text"]);
    expect(document.querySelector("swell-text")?.matches(":defined")).toBe(
      true,
    );
  });

  it.each(TAGS)("defines the kit tags %s renders in its shadow root", (tag) => {
    const el = document.createElement(tag);
    el.setAttribute("label", "Label");
    el.textContent = "Text";
    document.body.append(el);
    const inside = deep(el.shadowRoot ?? el).filter(
      (each) =>
        each.localName.startsWith("swell-") && !each.matches(":defined"),
    );
    expect(inside).toEqual([]);
  });

  it("exports onChange for bundled hosts", () => {
    expect(core.onChange).toBe(onChange);
  });

  it("lists its elements in the manifest", () => {
    expect(TAGS).toContain("swell-badge");
    expect(TAGS).toContain("swell-input");
  });

  it.each(TAGS)("hides %s with the hidden attribute", (tag) => {
    const el = document.createElement(tag);
    el.setAttribute("label", "Label");
    el.textContent = "Text";
    el.hidden = true;
    document.body.append(el);
    expect(getComputedStyle(el).display).toBe("none");
  });
});

describe("strokes", () => {
  beforeEach(() =>
    configure({
      border: { width: "3px", strong: { width: "4px" } },
      field: { ring: { width: "6px" } },
      components: { tabs: { indicator: { width: "5px" } } },
    }),
  );
  afterEach(() => configure({}));

  const mount = (html: string) => {
    document.body.insertAdjacentHTML("beforeend", html);
    return document.body.lastElementChild as Element;
  };
  const inner = (el: Element, selector: string) =>
    el.shadowRoot?.querySelector(selector) as Element;
  const style = (el: Element, pseudo?: string) => getComputedStyle(el, pseudo);

  const OPTION = "<swell-select-option>Peru</swell-select-option>";
  const STEPS = "<swell-tab>Cart</swell-tab><swell-tab>Pay</swell-tab>";

  it.each([
    [
      "an input's frame",
      '<swell-input label="Name"></swell-input>',
      (el: Element) => style(inner(el, '[part="frame"]')).borderTopWidth,
    ],
    [
      "a textarea's frame",
      '<swell-textarea label="Note"></swell-textarea>',
      (el: Element) => style(inner(el, '[part="frame"]')).borderTopWidth,
    ],
    [
      "a select's field",
      `<swell-select label="Country">${OPTION}</swell-select>`,
      (el: Element) => style(inner(el, ".field")).borderTopWidth,
    ],
    [
      "a select's list",
      `<swell-select label="Country">${OPTION}</swell-select>`,
      (el: Element) => style(inner(el, ".list")).borderTopWidth,
    ],
    [
      "the line between a select's options",
      `<swell-select label="Country">${OPTION}${OPTION}</swell-select>`,
      (el: Element) =>
        style(el.querySelectorAll("swell-select-option")[1] as Element)
          .borderTopWidth,
    ],
    [
      "a checkbox's box",
      '<swell-checkbox label="Agree"></swell-checkbox>',
      (el: Element) =>
        style(el.querySelector(".swell-checkbox-box") as Element)
          .borderTopWidth,
    ],
    [
      "a file field's area",
      '<swell-file label="Photo"></swell-file>',
      (el: Element) =>
        style(el.querySelector(".swell-file-area") as Element).borderTopWidth,
    ],
    [
      "a button",
      "<swell-button>Pay</swell-button>",
      (el: Element) => style(el).borderTopWidth,
    ],
    [
      "a card",
      "<swell-card>Text</swell-card>",
      (el: Element) => style(el).borderTopWidth,
    ],
    [
      "a chip",
      "<swell-chip>WELCOME10</swell-chip>",
      (el: Element) => style(el).borderTopWidth,
    ],
    [
      "a badge",
      "<swell-badge>New</swell-badge>",
      (el: Element) => style(el).borderTopWidth,
    ],
    [
      "a thumbnail's frame",
      "<swell-thumbnail>A</swell-thumbnail>",
      (el: Element) => style(inner(el, ".box"), "::after").borderTopWidth,
    ],
    [
      "a status message",
      "<swell-status>Saved</swell-status>",
      (el: Element) => style(inner(el, '[part="message"]')).borderTopWidth,
    ],
    [
      "a quantity",
      '<swell-quantity aria-label="Count"></swell-quantity>',
      (el: Element) => style(el).borderTopWidth,
    ],
    [
      "a divider",
      "<swell-divider></swell-divider>",
      (el: Element) => style(inner(el, ".line")).borderTopWidth,
    ],
    [
      "a popover's panel",
      '<swell-popover aria-label="Menu"><button slot="trigger">Open</button>Text</swell-popover>',
      (el: Element) => style(inner(el, '[part="panel"]')).borderTopWidth,
    ],
    [
      "a button option",
      '<swell-radio label="Size" appearance="button"><swell-radio-option value="s">S</swell-radio-option></swell-radio>',
      (el: Element) =>
        style(
          inner(el.querySelector("swell-radio-option") as Element, ".frame"),
        ).borderTopWidth,
    ],
    [
      "the line under tabs",
      `<swell-tabs aria-label="Steps">${STEPS}</swell-tabs>`,
      (el: Element) => style(inner(el, ".list")).borderBottomWidth,
    ],
  ])("draws %s with border.width", (_, html, width) => {
    expect(width(mount(html))).toBe("3px");
  });

  it.each([
    [
      "an outline button",
      '<swell-button appearance="outline">Edit</swell-button>',
      (el: Element) => style(el).borderTopWidth,
    ],
    [
      "an outline radio option's frame",
      '<swell-radio label="Ship" appearance="outline"><swell-radio-option value="a">A</swell-radio-option></swell-radio>',
      (el: Element) =>
        style(
          inner(el.querySelector("swell-radio-option") as Element, ".frame"),
        ).borderTopWidth,
    ],
    [
      "a radio circle",
      '<swell-radio label="Ship"><swell-radio-option value="a">A</swell-radio-option></swell-radio>',
      (el: Element) =>
        style(
          inner(
            el.querySelector("swell-radio-option") as Element,
            ".indicator",
          ),
        ).borderTopWidth,
    ],
    [
      "a skeleton card",
      '<swell-skeleton appearance="card"></swell-skeleton>',
      (el: Element) => style(el).borderTopWidth,
    ],
    [
      "the circle of a step",
      `<swell-tabs appearance="steps" aria-label="Steps">${STEPS}</swell-tabs>`,
      (el: Element) => style(inner(el, ".node")).borderTopWidth,
    ],
    [
      "the circle of a vertical step",
      `<swell-tabs appearance="steps" orientation="vertical" aria-label="Steps">${STEPS}</swell-tabs>`,
      (el: Element) =>
        style(inner(el.querySelector("swell-tab") as Element, ".node"))
          .borderTopWidth,
    ],
  ])("draws %s with border.strong.width", (_, html, width) => {
    expect(width(mount(html))).toBe("4px");
  });

  it.each([
    [
      "an invalid outline field",
      '<swell-input label="Name" invalid></swell-input>',
      (el: Element) => style(inner(el, '[part="frame"]')).boxShadow,
    ],
    [
      "an invalid outline textarea",
      '<swell-textarea label="Note" invalid></swell-textarea>',
      (el: Element) => style(inner(el, '[part="frame"]')).boxShadow,
    ],
    [
      "an invalid outline select",
      `<swell-select label="Country" invalid>${OPTION}</swell-select>`,
      (el: Element) => style(inner(el, ".field")).boxShadow,
    ],
    [
      "the current step",
      `<swell-tabs appearance="steps" aria-label="Steps">${STEPS}</swell-tabs>`,
      (el: Element) =>
        style(inner(el, '.tab[aria-selected="true"] .node')).boxShadow,
    ],
  ])("rings %s with field.ring.width", (_, html, shadow) => {
    expect(shadow(mount(html))).toMatch(/ 0px 0px 0px 6px$/);
  });

  it("draws the chosen tab's line with tabs.indicator.width, on the line under the list", () => {
    const tabs = mount(`<swell-tabs aria-label="Steps">${STEPS}</swell-tabs>`);
    const line = style(inner(tabs, '.tab[aria-selected="true"]'), "::after");
    expect([line.height, line.bottom]).toEqual(["5px", "-3px"]);
  });

  it("joins steps with lines of tabs.indicator.width", () => {
    const row = mount(
      `<swell-tabs appearance="steps" aria-label="Steps">${STEPS}</swell-tabs>`,
    );
    expect(style(inner(row, ".line")).height).toBe("5px");
    const column = mount(
      `<swell-tabs appearance="steps" orientation="vertical" aria-label="Steps">${STEPS}</swell-tabs>`,
    );
    const step = column.querySelector("swell-tab") as Element;
    const node = inner(step, ".node").getBoundingClientRect();
    const line = inner(step, ".line").getBoundingClientRect();
    expect(line.width).toBe(5);
    expect(line.left + line.width / 2).toBeCloseTo(
      node.left + node.width / 2,
      0,
    );
  });

  it("keeps the measures that make room for a border", () => {
    const quantity = mount(
      '<swell-quantity aria-label="Count"></swell-quantity>',
    );
    expect(style(inner(quantity, ".step")).height).toBe("42px");
    const chip = mount(
      '<swell-chip remove-label="Remove">WELCOME10</swell-chip>',
    );
    expect(style(inner(chip, '[part="remove"]')).marginInlineEnd).toBe("-3px");
    const input = mount('<swell-input label="Name"></swell-input>');
    expect(
      style(input.querySelector(".swell-input-control") as Element)
        .borderTopLeftRadius,
    ).toBe("5px");
    const select = mount(
      `<swell-select label="Country">${OPTION}</swell-select>`,
    );
    expect(style(inner(select, ".label")).insetInlineStart).toBe("17px");
    const disclosure = mount(
      '<swell-disclosure open><button slot="trigger">More</button>Text</swell-disclosure>',
    );
    expect(style(inner(disclosure, ".clip")).paddingTop).toBe("6px");
  });

  it("rounds the ends of the lines between steps by half their width", () => {
    const row = mount(
      `<swell-tabs appearance="steps" aria-label="Steps">${STEPS}</swell-tabs>`,
    );
    expect(style(inner(row, ".line")).borderTopLeftRadius).toBe("2.5px");
    const column = mount(
      `<swell-tabs appearance="steps" orientation="vertical" aria-label="Steps">${STEPS}</swell-tabs>`,
    );
    const step = column.querySelector("swell-tab") as Element;
    expect(style(inner(step, ".line")).borderTopLeftRadius).toBe("2.5px");
  });
});

describe("weights", () => {
  beforeEach(() =>
    configure({
      font: {
        medium: { weight: 410 },
        strong: { weight: 620 },
        bold: { weight: 810 },
        heading: { tracking: -0.05 },
      },
      components: {
        button: { font: { weight: 900 } },
        thumbnail: { font: { weight: 300 } },
      },
    }),
  );
  afterEach(() => configure({}));

  const mount = (html: string) => {
    document.body.insertAdjacentHTML("beforeend", html);
    return document.body.lastElementChild as Element;
  };
  const inner = (el: Element, selector: string) =>
    el.shadowRoot?.querySelector(selector) as Element;
  const option = (el: Element) =>
    el.querySelector("swell-radio-option") as Element;
  const weight = (el: Element) => getComputedStyle(el).fontWeight;

  const PERU = '<swell-select-option value="pe">Peru</swell-select-option>';
  const STEPS = "<swell-tab>Cart</swell-tab><swell-tab>Pay</swell-tab>";
  const RADIO = (appearance: string, extra = "") =>
    `<swell-radio label="Ship" appearance="${appearance}" ${extra}><swell-radio-option value="a">A<span slot="end">$5</span></swell-radio-option></swell-radio>`;

  it.each([
    [
      "a raised input label",
      '<swell-input label="Name" value="Ann"></swell-input>',
      (el: Element) => el.querySelector(".swell-input-label") as Element,
    ],
    [
      "a raised textarea label",
      '<swell-textarea label="Note" value="Hi"></swell-textarea>',
      (el: Element) => el.querySelector(".swell-textarea-label") as Element,
    ],
    [
      "a raised select label",
      `<swell-select label="Country" value="pe">${PERU}</swell-select>`,
      (el: Element) => inner(el, ".label"),
    ],
    [
      "the label of a button option",
      RADIO("button"),
      (el: Element) => inner(option(el), ".label"),
    ],
  ])("sets %s in font.medium.weight", (_, html, part) => {
    expect(weight(part(mount(html)))).toBe("410");
  });

  it.each([
    [
      "an input's error",
      '<swell-input label="Name" error="Required" invalid></swell-input>',
      (el: Element) => el.querySelector(".swell-input-error") as Element,
    ],
    [
      "a textarea's error",
      '<swell-textarea label="Note" error="Required" invalid></swell-textarea>',
      (el: Element) => el.querySelector(".swell-textarea-error") as Element,
    ],
    [
      "a select's error",
      `<swell-select label="Country" error="Required" invalid>${PERU}</swell-select>`,
      (el: Element) => inner(el, ".swell-select-error"),
    ],
    [
      "a checkbox's error",
      '<swell-checkbox label="Agree" error="Required" invalid></swell-checkbox>',
      (el: Element) => el.querySelector(".swell-checkbox-error") as Element,
    ],
    [
      "a radio group's error",
      RADIO("plain", 'error="Required" invalid'),
      (el: Element) => inner(el, ".swell-radio-error"),
    ],
    [
      "a field label",
      '<swell-input label="Name" size="xsmall"></swell-input>',
      (el: Element) => el.querySelector(".swell-input-label") as Element,
    ],
    [
      "a plain status message",
      '<swell-status appearance="plain">Saved</swell-status>',
      (el: Element) => inner(el, '[part="message"]'),
    ],
    [
      "a lookup's action",
      '<swell-lookup label="Address"><button slot="action">Enter it manually</button></swell-lookup>',
      (el: Element) => el.querySelector('[slot="action"]') as Element,
    ],
    [
      "a tab",
      `<swell-tabs aria-label="Steps">${STEPS}</swell-tabs>`,
      (el: Element) => inner(el, ".tab"),
    ],
    [
      "the label of an outline option",
      RADIO("outline"),
      (el: Element) => inner(option(el), ".label"),
    ],
    [
      "the label of a segmented option",
      RADIO("segmented"),
      (el: Element) => inner(option(el), ".label"),
    ],
    [
      "the end of a radio option",
      RADIO("plain"),
      (el: Element) => inner(option(el), ".end"),
    ],
    [
      "a plain link",
      '<swell-link appearance="plain">Edit</swell-link>',
      (el: Element) => inner(el, '[part="link"]'),
    ],
    ["a badge", "<swell-badge>New</swell-badge>", (el: Element) => el],
    [
      "strong text",
      '<swell-text type="strong">Total</swell-text>',
      (el: Element) => el,
    ],
  ])("sets %s in font.strong.weight", (_, html, part) => {
    expect(weight(part(mount(html)))).toBe("620");
  });

  it.each([
    [
      "the count of a quantity",
      '<swell-quantity aria-label="Count"></swell-quantity>',
      (el: Element) => el,
    ],
    [
      "the number of a step",
      `<swell-tabs appearance="steps" aria-label="Steps">${STEPS}</swell-tabs>`,
      (el: Element) => inner(el, ".node"),
    ],
    [
      "the number of a vertical step",
      `<swell-tabs appearance="steps" orientation="vertical" aria-label="Steps">${STEPS}</swell-tabs>`,
      (el: Element) => inner(el.querySelector("swell-tab") as Element, ".node"),
    ],
    [
      "the label of a chosen button option",
      RADIO("button", 'value="a"'),
      (el: Element) => inner(option(el), ".label"),
    ],
    ["a chip", "<swell-chip>WELCOME10</swell-chip>", (el: Element) => el],
    [
      "a small badge",
      '<swell-badge size="small">3</swell-badge>',
      (el: Element) => el,
    ],
    [
      "an eyebrow",
      '<swell-text type="eyebrow">New</swell-text>',
      (el: Element) => el,
    ],
  ])("sets %s in font.bold.weight", (_, html, part) => {
    expect(weight(part(mount(html)))).toBe("810");
  });

  it("sets a button, a thumbnail and tabs in their own weights", () => {
    expect(weight(mount("<swell-button>Pay</swell-button>"))).toBe("900");
    expect(weight(mount("<swell-thumbnail>AB</swell-thumbnail>"))).toBe("300");
    configure({ components: { tabs: { font: { weight: 730 } } } });
    const tabs = mount(`<swell-tabs aria-label="Steps">${STEPS}</swell-tabs>`);
    expect(weight(inner(tabs, ".tab"))).toBe("730");
  });

  it.each([
    [
      "a heading",
      '<swell-text type="heading">Order</swell-text>',
      (el: Element) => el,
    ],
    [
      "the label of a vertical step",
      `<swell-tabs appearance="steps" orientation="vertical" aria-label="Steps">${STEPS}</swell-tabs>`,
      (el: Element) =>
        inner(el.querySelector("swell-tab") as Element, ".toggle"),
    ],
  ])("tracks %s by font.heading.tracking", (_, html, part) => {
    const style = getComputedStyle(part(mount(html)));
    expect(
      parseFloat(style.letterSpacing) / parseFloat(style.fontSize),
    ).toBeCloseTo(-0.05, 3);
  });
});

describe("shadows", () => {
  beforeEach(() =>
    configure({
      overlay: { shadow: "0px 2px 4px 0px" },
      components: {
        button: {
          shadow: "0px 3px 6px 0px",
          hover: { shadow: "0px 5px 10px 0px" },
        },
        radio: { shadow: "0px 7px 14px 0px" },
        tabs: { shadow: "0px 9px 18px 0px" },
      },
    }),
  );
  afterEach(() => configure({}));

  const mount = (html: string) => {
    document.body.insertAdjacentHTML("beforeend", html);
    return document.body.lastElementChild as Element;
  };
  const inner = (el: Element, selector: string) =>
    el.shadowRoot?.querySelector(selector) as Element;
  const shadow = (el: Element) => getComputedStyle(el).boxShadow;
  const color = (token: string) => probe(`var(--swell-${token})`);
  // A component's own colors are declared inside it, so the tests name their defaults.
  const BUTTON_SHADOW = "rgba(58, 102, 245, 0.6)";
  const MARKER_SHADOW = "rgba(0, 0, 0, 0.1)";

  it.each([
    ["a filled button", "<swell-button>Pay</swell-button>", BUTTON_SHADOW],
    [
      "a filled secondary button",
      '<swell-button variant="secondary" appearance="filled">Pay</swell-button>',
      color("color-secondary-shadow"),
    ],
    [
      "a successful button",
      "<swell-button success>Paid</swell-button>",
      color("color-success"),
    ],
  ])("casts button.shadow under %s, in its own color", (_, html, token) => {
    expect(shadow(mount(html))).toBe(`${token} 0px 3px 6px 0px`);
  });

  it("casts button.hover.shadow under a filled button under the pointer", async () => {
    const el = mount("<swell-button>Pay</swell-button>");
    await userEvent.hover(el);
    for (const animation of el.getAnimations()) animation.finish();
    expect(shadow(el)).toBe(`${BUTTON_SHADOW} 0px 5px 10px 0px`);
  });

  it.each([
    [
      "a select's list",
      '<swell-select label="Country"><swell-select-option>Peru</swell-select-option></swell-select>',
      ".list",
    ],
    [
      "a lookup's list",
      '<swell-lookup label="Address"></swell-lookup>',
      '[part="list"]',
    ],
    [
      "a popover's panel",
      '<swell-popover aria-label="Menu"><button slot="trigger">Open</button>Text</swell-popover>',
      '[part="panel"]',
    ],
  ])("casts overlay.shadow under %s", (_, html, selector) => {
    expect(shadow(inner(mount(html), selector))).toBe(
      `${color("overlay-color-shadow")} 0px 2px 4px 0px`,
    );
  });

  it.each([
    [
      "a segmented radio group",
      '<swell-radio label="Ship" appearance="segmented" value="a"><swell-radio-option value="a">A</swell-radio-option><swell-radio-option value="b">B</swell-radio-option></swell-radio>',
      MARKER_SHADOW,
      "0px 7px 14px 0px",
    ],
    [
      "segmented tabs",
      '<swell-tabs appearance="segmented" aria-label="Steps"><swell-tab>A</swell-tab><swell-tab>B</swell-tab></swell-tabs>',
      MARKER_SHADOW,
      "0px 9px 18px 0px",
    ],
  ])("casts the marker's shadow of %s", (_, html, token, geometry) => {
    expect(shadow(inner(mount(html), ".marker"))).toContain(
      `${token} ${geometry}`,
    );
  });
});

describe("spacing and motion", () => {
  beforeEach(() =>
    configure({
      field: { gap: "11px" },
      overlay: { padding: "21px", offset: "17px", height: "150px" },
      motion: { duration: { loop: "999ms" } },
      components: {
        radio: { gap: "13px", button: { gap: "9px" } },
        button: { hover: { offset: "-3px" } },
      },
    }),
  );
  afterEach(() => configure({}));

  const mount = (html: string) => {
    document.body.insertAdjacentHTML("beforeend", html);
    return document.body.lastElementChild as Element;
  };
  const inner = (el: Element, selector: string) =>
    el.shadowRoot?.querySelector(selector) as Element;
  const style = (el: Element) => getComputedStyle(el);
  const OPTIONS = Array.from(
    { length: 12 },
    (_, i) =>
      `<swell-select-option value="${i}">Option ${i}</swell-select-option>`,
  ).join("");
  const RADIO = (appearance: string) =>
    `<swell-radio label="Ship" appearance="${appearance}"><swell-radio-option value="a">A</swell-radio-option><swell-radio-option value="b">B</swell-radio-option></swell-radio>`;

  it.each([
    [
      "an input",
      '<swell-input label="Name" hint="Hint"></swell-input>',
      (el: Element) => el,
    ],
    [
      "a textarea",
      '<swell-textarea label="Note" hint="Hint"></swell-textarea>',
      (el: Element) => el,
    ],
    [
      "a select",
      `<swell-select label="Country" hint="Hint">${OPTIONS}</swell-select>`,
      (el: Element) => el,
    ],
    [
      "a select's box",
      `<swell-select label="Country" hint="Hint">${OPTIONS}</swell-select>`,
      (el: Element) => inner(el, ".box"),
    ],
    [
      "a checkbox",
      '<swell-checkbox label="Agree" hint="Hint"></swell-checkbox>',
      (el: Element) => el,
    ],
    [
      "a switch",
      '<swell-switch label="Sync" hint="Hint"></swell-switch>',
      (el: Element) => el,
    ],
    [
      "a file field",
      '<swell-file label="Photo" hint="Hint"></swell-file>',
      (el: Element) => el,
    ],
    ["a radio group", RADIO("plain"), (el: Element) => inner(el, ".group")],
  ])("spaces %s by field.gap", (_, html, part) => {
    expect(style(part(mount(html))).rowGap).toBe("11px");
  });

  it("spaces radio options by radio.gap, and button options by radio.button.gap", () => {
    expect(style(inner(mount(RADIO("plain")), ".options")).rowGap).toBe("13px");
    expect(style(inner(mount(RADIO("outline")), ".options")).rowGap).toBe(
      "13px",
    );
    expect(style(inner(mount(RADIO("button")), ".options")).columnGap).toBe(
      "9px",
    );
  });

  it("pads a popover's panel by overlay.padding", () => {
    const popover = mount(
      '<swell-popover aria-label="Menu"><button slot="trigger">Open</button>Text</swell-popover>',
    );
    expect(style(inner(popover, '[part="panel"]')).paddingTop).toBe("21px");
  });

  it("places a list overlay.offset from its field and no taller than overlay.height", async () => {
    const select = mount(
      `<swell-select label="Country">${OPTIONS}</swell-select>`,
    );
    await userEvent.click(inner(select, ".field"), { force: true });
    const list = inner(select, ".list");
    for (const animation of list.getAnimations()) animation.finish();
    const field = inner(select, ".field").getBoundingClientRect();
    const box = list.getBoundingClientRect();
    expect(box.top - field.bottom).toBeCloseTo(17, 0);
    expect(box.height).toBeLessThanOrEqual(150);
  });

  it("turns a spinner and sweeps a skeleton by motion.duration.loop", () => {
    const skeleton = mount("<swell-skeleton></swell-skeleton>");
    expect(style(skeleton).animationDuration).toBe("0.999s");
    const button = mount("<swell-button loading>Pay</swell-button>");
    expect(style(inner(button, ".spinner")).animationDuration).toBe("0.666s");
  });

  it("lifts a button under the pointer by button.hover.offset", async () => {
    const button = mount("<swell-button>Pay</swell-button>");
    await userEvent.hover(button);
    for (const animation of button.getAnimations()) animation.finish();
    expect(style(button).transform).toBe("matrix(1, 0, 0, 1, 0, -3)");
  });

  it("spaces a divider's label by the control text and hangs a thumbnail's badge by an eighth of its height", () => {
    configure({ control: { font: { size: "20px" } } });
    const divider = mount("<swell-divider>or</swell-divider>");
    expect(style(divider).columnGap).toBe("20px");
    const thumbnail = mount(
      '<swell-thumbnail size="xsmall">O<swell-badge slot="badge" size="small">2</swell-badge></swell-thumbnail>',
    );
    const badge = style(thumbnail.querySelector("swell-badge") as Element);
    expect([badge.top, badge.insetInlineEnd]).toEqual(["-4px", "-4px"]);
  });

  it("measures steps by their text, so a large step is larger", () => {
    const STEPS = "<swell-tab>Cart</swell-tab><swell-tab>Pay</swell-tab>";
    const row = mount(
      `<swell-tabs appearance="steps" size="large" aria-label="Steps">${STEPS}</swell-tabs>`,
    );
    expect(style(inner(row, ".list")).columnGap).toBe("12px");
    expect(style(inner(row, ".tab")).columnGap).toBe("10px");
    const column = mount(
      `<swell-tabs appearance="steps" orientation="vertical" size="large" aria-label="Steps">${STEPS}</swell-tabs>`,
    );
    const step = column.querySelector("swell-tab") as Element;
    expect(style(inner(step, ".head")).columnGap).toBe("14px");
    expect(style(inner(step, ".summary")).paddingTop).toBe("6px");
    expect(style(step).paddingInlineStart).toBe("50px");
    expect(style(inner(step, ".line")).top).toBe("42px");
  });
});

/** Every interactive element that a disabled fieldset disables, as it does a native control; a link and a tab navigate and stay. */
const DISABLABLE = [
  '<swell-input label="Email"></swell-input>',
  '<swell-textarea label="Note"></swell-textarea>',
  '<swell-lookup label="Address"></swell-lookup>',
  '<swell-checkbox label="News"></swell-checkbox>',
  '<swell-switch label="Sync"></swell-switch>',
  '<swell-file label="Photo"></swell-file>',
  '<swell-select label="Country"><swell-select-option value="US">United States</swell-select-option></swell-select>',
  '<swell-radio label="Delivery" value="a"><swell-radio-option value="a">A</swell-radio-option></swell-radio>',
  '<swell-radio label="Delivery" appearance="segmented" value="a"><swell-radio-option value="a">A</swell-radio-option></swell-radio>',
  '<swell-quantity aria-label="Quantity" value="1"></swell-quantity>',
  "<swell-button>Pay</swell-button>",
  '<swell-chip remove-label="Remove WELCOME10">WELCOME10</swell-chip>',
];

describe("disabled", () => {
  /** The opacity and cursor of the element and of everything inside it, once its animations end. */
  const look = (el: Element) => {
    for (const animation of document.getAnimations()) animation.finish();
    const tree = [
      el,
      ...deep(el),
      ...(el.shadowRoot ? deep(el.shadowRoot) : []),
    ];
    return tree.map((each) => {
      const style = getComputedStyle(each);
      return `${each.localName}.${each.className} ${style.opacity} ${style.cursor}`;
    });
  };
  const mount = (html: string) => {
    const host = document.createElement("div");
    host.innerHTML = html;
    document.body.append(host);
    return host.querySelector("[data-under-test], fieldset > *") as Element;
  };

  it.each(DISABLABLE)(
    "draws %s in a disabled fieldset as with its own disabled attribute",
    async (html) => {
      const tag = html.slice(1, html.search(/[\s>]/));
      await core.ready([tag]);
      const own = mount(
        html.replace(`<${tag}`, `<${tag} data-under-test disabled`),
      );
      const enabled = mount(html.replace(`<${tag}`, `<${tag} data-under-test`));
      const inFieldset = mount(`<fieldset disabled>${html}</fieldset>`);
      expect(look(own)).not.toEqual(look(enabled));
      expect(look(inFieldset)).toEqual(look(own));
    },
  );
});
