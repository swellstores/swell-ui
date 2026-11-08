import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import { mount } from "../../../testing/probe.ts";
import "../input/input.ts";
import { SwellLookup } from "./lookup.ts";

const ADDRESSES = `
  <swell-lookup-list>
    <swell-lookup-option value="a" hint="Mountain View, CA 94043">1600 Amphitheatre Pkwy</swell-lookup-option>
    <swell-lookup-option value="b" hint="Cupertino, CA 95014">1 Apple Park Way</swell-lookup-option>
    <swell-lookup-option value="c" hint="Seattle, WA 98109" disabled>410 Terry Ave N</swell-lookup-option>
  </swell-lookup-list>`;

const LOOKUP = `<swell-lookup label="Address">${ADDRESSES}</swell-lookup>`;

const control = (el: Element) => el.querySelector("input") as HTMLInputElement;
const list = (el: Element) =>
  el.querySelector(":scope > swell-lookup-list") as HTMLElement;
const frame = (el: Element) =>
  el.shadowRoot?.querySelector('[part="frame"]') as HTMLElement;
const label = (el: Element) => el.querySelector("label") as HTMLElement;

afterEach(() => {
  document.body.replaceChildren();
  configure({});
});

/** The computed properties that draw a text field. */
const LOOK = [
  "height",
  "border-top-width",
  "border-bottom-width",
  "border-top-color",
  "border-top-left-radius",
  "background-color",
] as const;
const TEXT = ["font-size", "padding-left", "padding-top", "color"] as const;

function look(el: Element) {
  const read = (element: Element, names: readonly string[]) =>
    names.map((name) => getComputedStyle(element).getPropertyValue(name));
  return {
    frame: read(frame(el), LOOK),
    control: read(control(el), TEXT),
    label: read(label(el), TEXT),
  };
}

describe("swell-lookup", () => {
  it("is a swell-input", () => {
    expect(mount(LOOKUP)).toBeInstanceOf(SwellLookup);
    expect(SwellLookup.prototype).toBeInstanceOf(
      customElements.get("swell-input"),
    );
  });

  for (const appearance of ["outline", "filled", "underline"])
    for (const size of ["small", "medium", "large"])
      it(`draws its field as swell-input does: ${appearance}, ${size}`, () => {
        const attributes = `label="Address" appearance="${appearance}" size="${size}" value="1600"`;
        const input = mount(`<swell-input ${attributes}></swell-input>`);
        const lookup = mount(
          `<swell-lookup ${attributes}>${ADDRESSES}</swell-lookup>`,
        );
        expect(look(lookup)).toEqual(look(input));
      });

  it("draws a start icon as swell-input does", () => {
    const icon = '<svg slot="start" viewBox="0 0 24 24"></svg>';
    const input = mount(`<swell-input label="Address">${icon}</swell-input>`);
    const lookup = mount(
      `<swell-lookup label="Address">${icon}</swell-lookup>`,
    );
    expect(look(lookup)).toEqual(look(input));
    const width = (el: Element) =>
      el.querySelector("svg")?.getBoundingClientRect().width;
    expect(width(lookup)).toBe(18);
    expect(width(lookup)).toBe(width(input));
  });

  it("keeps its list out of sight until it opens", () => {
    const el = mount(LOOKUP);
    expect(list(el).getBoundingClientRect().height).toBe(0);
    expect(list(el).checkVisibility()).toBe(false);
  });

  it("makes its input a combobox that controls the list", async () => {
    const el = mount(LOOKUP);
    await expect
      .element(page.getByRole("combobox", { name: "Address" }))
      .toBeInTheDocument();
    const input = control(el);
    expect(input.getAttribute("aria-autocomplete")).toBe("list");
    expect(input.getAttribute("aria-expanded")).toBe("false");
    const controls = input.getAttribute("aria-controls") ?? "";
    expect(document.getElementById(controls)).toBe(list(el));
  });

  it("stays a text box without a list", async () => {
    const el = mount('<swell-lookup label="Address"></swell-lookup>');
    await expect
      .element(page.getByRole("textbox", { name: "Address" }))
      .toBeInTheDocument();
    for (const name of [
      "role",
      "aria-autocomplete",
      "aria-expanded",
      "aria-controls",
    ])
      expect(control(el).hasAttribute(name)).toBe(false);
  });

  it("becomes a combobox when the host adds a list, and a text box when it removes it", async () => {
    const el = mount('<swell-lookup label="Address"></swell-lookup>');
    el.insertAdjacentHTML("beforeend", ADDRESSES);
    await expect.poll(() => control(el).getAttribute("role")).toBe("combobox");
    expect(
      document.getElementById(control(el).getAttribute("aria-controls") ?? ""),
    ).toBe(list(el));
    list(el).remove();
    await expect.poll(() => control(el).hasAttribute("role")).toBe(false);
    expect(control(el).hasAttribute("aria-controls")).toBe(false);
  });

  it("names its list after its label", () => {
    const el = mount(LOOKUP);
    const names = list(el).getAttribute("aria-labelledby") ?? "";
    expect(document.getElementById(names)).toBe(label(el));
    expect(list(el).getAttribute("role")).toBe("listbox");
  });

  it("gives each lookup its own ids", () => {
    const one = mount(LOOKUP);
    const two = mount(LOOKUP);
    const ids = [one, two].flatMap((el) => [
      list(el).id,
      ...[...el.querySelectorAll("swell-lookup-option")].map(
        (option) => option.id,
      ),
    ]);
    expect(ids.every(Boolean)).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("resolves its ids inside a host's shadow root", () => {
    const host = mount("<div></div>");
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = LOOKUP;
    const el = root.querySelector("swell-lookup") as SwellLookup;
    const input = control(el);
    expect(root.getElementById(input.getAttribute("aria-controls") ?? "")).toBe(
      list(el),
    );
    expect(
      root.getElementById(list(el).getAttribute("aria-labelledby") ?? ""),
    ).toBe(label(el));
    expect(getComputedStyle(frame(el)).borderTopWidth).toBe("1px");
  });

  it("keeps one list in a deep clone, with ids of its own", () => {
    const el = mount(LOOKUP);
    const copy = el.cloneNode(true) as SwellLookup;
    document.body.append(copy);
    expect(copy.querySelectorAll(":scope > swell-lookup-list")).toHaveLength(1);
    expect(copy.querySelectorAll("swell-lookup-option")).toHaveLength(3);
    expect(list(copy).id).not.toBe(list(el).id);
    expect(
      document.getElementById(
        control(copy).getAttribute("aria-controls") ?? "",
      ),
    ).toBe(list(copy));
    const ids = [...document.querySelectorAll("[id]")].map((node) => node.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("keeps a clone inserted before its original apart", () => {
    const el = mount(LOOKUP);
    const copy = el.cloneNode(true) as SwellLookup;
    el.before(copy);
    const ids = [...document.querySelectorAll("[id]")].map((node) => node.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(
      document.getElementById(control(el).getAttribute("aria-controls") ?? ""),
    ).toBe(list(el));
  });
});
