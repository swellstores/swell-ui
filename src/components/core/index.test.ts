import { afterEach, beforeEach, describe, expect, it } from "vitest";
import manifest from "../../../custom-elements.json";
import { configure } from "../../runtime/config.ts";
import "./index.ts";

interface Manifest {
  modules: { declarations?: { tagName?: string }[] }[];
}

/** Every element of the core bundle, from the manifest, so a new component is checked too. */
const TAGS = (manifest as unknown as Manifest).modules
  .flatMap((module) => module.declarations ?? [])
  .flatMap(({ tagName }) => (tagName?.startsWith("swell-") ? [tagName] : []));

afterEach(() => document.body.replaceChildren());

describe("the core bundle", () => {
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
  });
});
