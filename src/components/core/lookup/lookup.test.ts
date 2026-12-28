import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import { mount, probe } from "../../../testing/probe.ts";
import "../input/input.ts";
import { SwellLookup } from "./lookup.ts";
import type { SwellLookupOption } from "./lookup-option.ts";

const ADDRESSES = `
  <swell-lookup-list>
    <swell-lookup-option value="a" hint="Mountain View, CA 94043">1600 Amphitheatre Pkwy</swell-lookup-option>
    <swell-lookup-option value="b" hint="Cupertino, CA 95014">1 Apple Park Way</swell-lookup-option>
    <swell-lookup-option value="c" hint="Seattle, WA 98109" disabled>410 Terry Ave N</swell-lookup-option>
  </swell-lookup-list>`;

const LOOKUP = `<swell-lookup label="Address">${ADDRESSES}</swell-lookup>`;
const TRANSPARENT = "rgba(0, 0, 0, 0)";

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
    for (const size of ["xsmall", "small", "medium", "large", "xlarge"])
      it(`draws its field as swell-input does: ${appearance}, ${size}`, () => {
        const attributes = `label="Address" appearance="${appearance}" size="${size}" value="1600"`;
        const input = mount(`<swell-input ${attributes}></swell-input>`);
        const lookup = mount(
          `<swell-lookup ${attributes}>${ADDRESSES}</swell-lookup>`,
        );
        expect(look(lookup)).toEqual(look(input));
      });

  it("keeps the danger look on a focused invalid field as swell-input does", () => {
    const el = mount(
      LOOKUP.replace("<swell-lookup ", "<swell-lookup invalid "),
    );
    control(el).focus();
    for (const animation of frame(el).getAnimations()) animation.finish();
    const style = getComputedStyle(frame(el));
    const danger = probe("var(--swell-color-danger)", "border-top-color");
    expect(style.borderTopColor).toBe(danger);
    expect(style.boxShadow).toContain(
      probe("var(--swell-field-invalid-color-ring)"),
    );
    expect(style.boxShadow).toContain(danger);
  });

  it("puts its label above at size xsmall, where a floating label has no room", () => {
    configure({ field: { label: { position: "floating" } } });
    const el = mount(
      LOOKUP.replace("<swell-lookup", '<swell-lookup size="xsmall"'),
    );
    expect(el.matches(":state(above)")).toBe(true);
  });

  it.each([
    ["xsmall", 12],
    ["xlarge", 18],
  ])("gives its options the text of size %s", (size, text) => {
    const el = mount(
      LOOKUP.replace("<swell-lookup", `<swell-lookup size="${size}"`),
    );
    const style = getComputedStyle(
      el.querySelector("swell-lookup-option") as Element,
    );
    expect([style.fontSize, style.paddingTop, style.paddingLeft]).toEqual([
      `${text}px`,
      `${text - 2}px`,
      `${text + 2}px`,
    ]);
  });

  it("draws the optional marker as swell-input does", () => {
    const marker = (el: Element) =>
      getComputedStyle(el.querySelector('[class$="-optional"]') as Element);
    const input = mount(
      '<swell-input label="Address" optional="(optional)"></swell-input>',
    );
    const lookup = mount(
      `<swell-lookup label="Address" optional="(optional)">${ADDRESSES}</swell-lookup>`,
    );
    expect([marker(lookup).color, marker(lookup).fontWeight]).toEqual([
      marker(input).color,
      marker(input).fontWeight,
    ]);
    expect(lookup.querySelector("label")?.textContent).toBe(
      "Address (optional)",
    );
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

  it("names its input and its list after its aria-label without a label, and follows both", async () => {
    const el = mount(LOOKUP.replace(/label="[^"]*"/, 'aria-label="Ship to"'));
    expect(control(el).getAttribute("aria-label")).toBe("Ship to");
    expect(list(el).getAttribute("aria-label")).toBe("Ship to");
    expect(list(el).hasAttribute("aria-labelledby")).toBe(false);
    el.setAttribute("label", "Address");
    await expect
      .poll(() => list(el).getAttribute("aria-labelledby"))
      .toBe(label(el).id);
    expect(list(el).hasAttribute("aria-label")).toBe(false);
    expect(control(el).hasAttribute("aria-label")).toBe(false);
  });

  it("keeps a name and an id the host gave its list", () => {
    const named = mount(
      `<swell-lookup label="Address"><swell-lookup-list id="swell-lookup-list-billing" aria-label="Places"></swell-lookup-list></swell-lookup>`,
    );
    expect(list(named).id).toBe("swell-lookup-list-billing");
    expect(list(named).hasAttribute("aria-labelledby")).toBe(false);
    expect(control(named).getAttribute("aria-controls")).toBe(
      "swell-lookup-list-billing",
    );
    const pointed = mount(
      `<span id="places">Places</span><swell-lookup label="Address"><swell-lookup-list aria-labelledby="places"></swell-lookup-list></swell-lookup>`,
    );
    const el = pointed.parentElement?.querySelector("swell-lookup") as Element;
    expect(list(el).getAttribute("aria-labelledby")).toBe("places");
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

const popup = (el: Element) =>
  el.shadowRoot?.querySelector('[part="list"]') as HTMLElement;
const isOpen = (el: Element) => popup(el).matches(":popover-open");
const options = (el: Element) => [
  ...el.querySelectorAll<SwellLookupOption>("swell-lookup-option"),
];
/** Finishes the popup's entrance, so it shows its final place and look. */
const rest = (el: Element) => {
  for (const animation of popup(el).getAnimations()) animation.finish();
};
/** Waits for the field to take in a change of its children. */
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("swell-lookup popup", () => {
  it("opens while the user types and the list has suggestions", async () => {
    const el = mount(LOOKUP);
    expect(isOpen(el)).toBe(false);
    await userEvent.type(control(el), "1");
    expect(isOpen(el)).toBe(true);
    expect(control(el).getAttribute("aria-expanded")).toBe("true");
    await expect
      .element(page.getByRole("listbox", { name: "Address" }))
      .toBeVisible();
  });

  it("opens on an input event from script, as a host's tests send one", () => {
    const el = mount(LOOKUP);
    control(el).focus();
    control(el).value = "1";
    control(el).dispatchEvent(new Event("input", { bubbles: true }));
    expect(isOpen(el)).toBe(true);
  });

  it("stays closed when the host sets the value", () => {
    const el = mount(LOOKUP);
    control(el).focus();
    (el as SwellLookup).value = "1600";
    expect(isOpen(el)).toBe(false);
  });

  it("stays closed on focus and on a click", async () => {
    const el = mount(LOOKUP);
    await userEvent.click(control(el));
    await tick();
    expect(isOpen(el)).toBe(false);
    expect(control(el).getAttribute("aria-expanded")).toBe("false");
  });

  it("stays closed while typing with an empty list, and opens when results arrive", async () => {
    const el = mount(
      '<swell-lookup label="Address"><swell-lookup-list></swell-lookup-list></swell-lookup>',
    );
    await userEvent.type(control(el), "16");
    expect(isOpen(el)).toBe(false);
    list(el).innerHTML =
      "<swell-lookup-option>1600 Amphitheatre Pkwy</swell-lookup-option>";
    await expect.poll(() => isOpen(el)).toBe(true);
  });

  it("opens for a list that only says nothing was found", async () => {
    const el = mount(
      '<swell-lookup label="Address"><swell-lookup-list><swell-lookup-option disabled>Nothing found</swell-lookup-option></swell-lookup-list></swell-lookup>',
    );
    await userEvent.type(control(el), "zz");
    expect(isOpen(el)).toBe(true);
  });

  it("keeps closed when results arrive without typing", async () => {
    const el = mount(
      '<swell-lookup label="Address"><swell-lookup-list></swell-lookup-list></swell-lookup>',
    );
    control(el).focus();
    list(el).innerHTML =
      "<swell-lookup-option>1 Apple Park Way</swell-lookup-option>";
    await tick();
    expect(isOpen(el)).toBe(false);
  });

  it("closes when the list empties, and opens again when results come back", async () => {
    const el = mount(LOOKUP);
    await userEvent.type(control(el), "1");
    const saved = list(el).innerHTML;
    list(el).replaceChildren();
    await expect.poll(() => isOpen(el)).toBe(false);
    expect(control(el).getAttribute("aria-expanded")).toBe("false");
    list(el).innerHTML = saved;
    await expect.poll(() => isOpen(el)).toBe(true);
  });

  it("keeps open while a framework replaces every option", async () => {
    const el = mount(LOOKUP);
    await userEvent.type(control(el), "1");
    const toggles = vi.fn();
    popup(el).addEventListener("toggle", toggles);
    list(el).replaceChildren();
    list(el).insertAdjacentHTML(
      "beforeend",
      "<swell-lookup-option>16 Main St</swell-lookup-option>",
    );
    await tick();
    expect(isOpen(el)).toBe(true);
    expect(toggles).not.toHaveBeenCalled();
  });

  it("closes on Escape, keeps the text, and stays closed until the user types again", async () => {
    const el = mount(LOOKUP);
    await userEvent.type(control(el), "16");
    await userEvent.keyboard("{Escape}");
    expect(isOpen(el)).toBe(false);
    expect(control(el).value).toBe("16");
    expect(document.activeElement).toBe(control(el));
    list(el).insertAdjacentHTML(
      "beforeend",
      "<swell-lookup-option>16 Main St</swell-lookup-option>",
    );
    await tick();
    expect(isOpen(el)).toBe(false);
    await userEvent.type(control(el), "0");
    expect(isOpen(el)).toBe(true);
  });

  it("closes when the focus leaves the field", async () => {
    const before = mount('<input aria-label="City">');
    const el = mount(LOOKUP);
    await userEvent.type(control(el), "1");
    await userEvent.click(before);
    expect(isOpen(el)).toBe(false);
    expect(control(el).getAttribute("aria-expanded")).toBe("false");
  });

  it("closes when the field becomes disabled or read-only", async () => {
    for (const name of ["disabled", "readonly"]) {
      const el = mount(LOOKUP);
      await userEvent.type(control(el), "1");
      expect(isOpen(el)).toBe(true);
      el.toggleAttribute(name, true);
      expect(isOpen(el)).toBe(false);
      el.remove();
    }
  });

  it("closes when it leaves the page", async () => {
    const el = mount(LOOKUP);
    await userEvent.type(control(el), "1");
    const parent = el.parentElement as HTMLElement;
    el.remove();
    parent.append(el);
    expect(isOpen(el)).toBe(false);
    expect(control(el).getAttribute("aria-expanded")).toBe("false");
  });

  it("chooses a suggestion on a click: writes its label, fires input and change, and closes", async () => {
    const el = mount(LOOKUP);
    await userEvent.type(control(el), "1");
    const events: string[] = [];
    el.addEventListener("input", (event) =>
      events.push(`input:${event.inputType}`),
    );
    el.addEventListener("change", () => events.push("change"));
    await userEvent.click(options(el)[1] as Element);
    expect(isOpen(el)).toBe(false);
    await tick();
    expect(control(el).value).toBe("1 Apple Park Way");
    expect(events).toEqual(["input:insertReplacementText", "change"]);
    expect(isOpen(el)).toBe(false);
    expect(document.activeElement).toBe(control(el));
    list(el).insertAdjacentHTML(
      "beforeend",
      "<swell-lookup-option>1 Infinite Loop</swell-lookup-option>",
    );
    await tick();
    expect(isOpen(el)).toBe(false);
  });

  it("gives the host the chosen option in its click", async () => {
    const el = mount(LOOKUP);
    await userEvent.type(control(el), "1");
    const chosen = vi.fn((event: Event) =>
      (event.target as Element)
        .closest("swell-lookup-option")
        ?.getAttribute("value"),
    );
    el.addEventListener("click", chosen);
    await userEvent.click(options(el)[0] as Element);
    expect(chosen).toHaveReturnedWith("a");
  });

  it("keeps the text when the host prevents the click's default", async () => {
    const el = mount(LOOKUP);
    await userEvent.type(control(el), "16");
    const input = vi.fn();
    el.addEventListener("input", input);
    options(el)[0]?.addEventListener("click", (event) =>
      event.preventDefault(),
    );
    await userEvent.click(options(el)[0] as Element);
    await tick();
    expect(control(el).value).toBe("16");
    expect(input).not.toHaveBeenCalled();
    expect(isOpen(el)).toBe(false);
  });

  it("keeps the text when a handler on the page prevents the default, as a framework's delegated handler does", async () => {
    const el = mount(LOOKUP);
    await userEvent.type(control(el), "16");
    const prevent = (event: Event) => event.preventDefault();
    document.addEventListener("click", prevent);
    try {
      await userEvent.click(options(el)[0] as Element);
      await tick();
      expect(control(el).value).toBe("16");
    } finally {
      document.removeEventListener("click", prevent);
    }
  });

  it("ignores a click on a disabled suggestion", async () => {
    const el = mount(LOOKUP);
    await userEvent.type(control(el), "4");
    const input = vi.fn();
    el.addEventListener("input", input);
    (options(el)[2] as Element).dispatchEvent(
      new MouseEvent("click", { bubbles: true }),
    );
    await tick();
    expect(control(el).value).toBe("4");
    expect(input).not.toHaveBeenCalled();
    expect(isOpen(el)).toBe(true);
  });

  it("keeps the focus in the input on a press on a suggestion or on the list's border", async () => {
    const el = mount(LOOKUP);
    await userEvent.type(control(el), "1");
    rest(el);
    const box = popup(el).getBoundingClientRect();
    for (const target of [options(el)[0] as Element, popup(el)]) {
      const down = new MouseEvent("mousedown", {
        bubbles: true,
        cancelable: true,
        composed: true,
        clientX: box.left + 0.5,
        clientY: box.top + 0.5,
      });
      target.dispatchEvent(down);
      expect(down.defaultPrevented).toBe(true);
    }
    expect(document.activeElement).toBe(control(el));
    expect(isOpen(el)).toBe(true);
    // A real press on the list's left border, halfway down, where no suggestion takes it: the position counts from inside the border.
    await userEvent.click(popup(el), {
      position: { x: -1, y: Math.round(box.height / 2) },
    });
    expect(document.activeElement).toBe(control(el));
    expect(isOpen(el)).toBe(true);
  });

  it("lines its list up with the field's end edge when it would leave the window", async () => {
    const el = mount(
      `<div style="display: flex; justify-content: flex-end"><div style="width: 160px">${LOOKUP}</div></div>`,
    ).querySelector("swell-lookup") as SwellLookup;
    popup(el).style.width = "320px";
    await userEvent.type(control(el), "1");
    rest(el);
    expect(
      Math.abs(
        popup(el).getBoundingClientRect().right -
          frame(el).getBoundingClientRect().right,
      ),
    ).toBeLessThanOrEqual(0.5);
  });

  it("opens 12px below the field, at least as wide, or above it near the bottom of the window", async () => {
    const top = mount(LOOKUP);
    await userEvent.type(control(top), "1");
    rest(top);
    const field = frame(top).getBoundingClientRect();
    const below = popup(top).getBoundingClientRect();
    expect(Math.abs(below.top - field.bottom - 12)).toBeLessThanOrEqual(0.5);
    expect(below.width).toBeGreaterThanOrEqual(field.width - 0.5);
    document.body.replaceChildren();
    const low = mount(
      `<div style="position: fixed; bottom: 40px; left: 0; right: 0">${LOOKUP}</div>`,
    ).querySelector("swell-lookup") as SwellLookup;
    await userEvent.type(control(low), "1");
    rest(low);
    const lowField = frame(low).getBoundingClientRect();
    const above = popup(low).getBoundingClientRect();
    expect(Math.abs(lowField.top - above.bottom - 12)).toBeLessThanOrEqual(0.5);
    const origin = getComputedStyle(popup(low)).transformOrigin.split(" ");
    expect(parseFloat(origin[1] ?? "")).toBeCloseTo(above.height, 0);
  });

  it("lines its list up with the field's right edge in a right-to-left lookup", async () => {
    const el = mount(
      LOOKUP.replace("<swell-lookup ", '<swell-lookup dir="rtl" '),
    );
    await userEvent.type(control(el), "1");
    rest(el);
    const field = frame(el).getBoundingClientRect();
    const box = popup(el).getBoundingClientRect();
    expect(Math.abs(box.right - field.right)).toBeLessThan(1);
  });

  it("lines its list up again when a suggestion's text changes while it is open", async () => {
    const el = mount(
      `<div style="display: flex; justify-content: flex-end"><div style="width: 200px">${LOOKUP.replace("<swell-lookup ", '<swell-lookup dir="rtl" ')}</div></div>`,
    ).querySelector("swell-lookup") as SwellLookup;
    await userEvent.type(control(el), "1");
    rest(el);
    (options(el)[0]?.firstChild as Text).data +=
      " and a much longer line that widens the list";
    await tick();
    rest(el);
    const field = frame(el).getBoundingClientRect();
    const box = popup(el).getBoundingClientRect();
    expect(box.width).toBeGreaterThan(field.width + 40);
    expect(Math.abs(box.right - field.right)).toBeLessThan(1);
  });

  it("sets its list in the base line height", () => {
    configure({ font: { leading: 2 } });
    const el = mount(LOOKUP);
    expect(getComputedStyle(popup(el)).lineHeight).toBe("28px");
  });

  it("follows the field when the page scrolls", async () => {
    document.body.style.height = "3000px";
    try {
      const el = mount(LOOKUP);
      await userEvent.type(control(el), "1");
      rest(el);
      scrollBy(0, 40);
      await new Promise((resolve) => requestAnimationFrame(resolve));
      const field = frame(el).getBoundingClientRect();
      const box = popup(el).getBoundingClientRect();
      expect(Math.abs(box.top - field.bottom - 12)).toBeLessThanOrEqual(0.5);
    } finally {
      scrollTo(0, 0);
      document.body.style.height = "";
    }
  });

  it("draws its list from the overlay tokens, as a select does", async () => {
    configure({
      overlay: {
        color: { background: "#fafafa", border: "#00ff00" },
        border: { radius: "4px" },
      },
    });
    const el = mount(LOOKUP);
    await userEvent.type(control(el), "1");
    rest(el);
    const style = getComputedStyle(popup(el));
    expect(style.backgroundColor).toBe("rgb(250, 250, 250)");
    expect(style.borderTopColor).toBe("rgb(0, 255, 0)");
    expect(style.borderTopWidth).toBe("1px");
    expect(style.borderTopLeftRadius).toBe("4px");
    expect(style.paddingTop).toBe("0px");
    expect(style.boxShadow).not.toBe("none");
    expect(parseFloat(style.maxHeight)).toBeLessThanOrEqual(320);
    const [first, second] = options(el);
    expect(getComputedStyle(first as Element).borderTopWidth).toBe("0px");
    expect(getComputedStyle(second as Element).borderTopColor).toBe(
      "rgb(0, 255, 0)",
    );
  });

  it("highlights the suggestion under the pointer", async () => {
    const el = mount(LOOKUP);
    await userEvent.type(control(el), "1");
    rest(el);
    const [first] = options(el);
    await userEvent.hover(first as Element);
    for (const animation of (first as Element).getAnimations())
      animation.finish();
    expect(getComputedStyle(first as Element).backgroundColor).toBe(
      probe("var(--swell-color-secondary-background)"),
    );
  });

  it("pops in from .96 of its size, from the field's side, at the base duration and easing", async () => {
    configure({
      motion: {
        duration: { base: "20s" },
        easing: "cubic-bezier(0.1, 0.2, 0.3, 0.4)",
      },
    });
    /** The scale and the vertical shift the running entrance starts from, and its timing. */
    const entrance = (el: Element) => {
      const [animation] = popup(el).getAnimations();
      const effect = animation?.effect as KeyframeEffect | undefined;
      const [from] = effect?.getKeyframes() ?? [];
      const matrix = new DOMMatrix(String(from?.transform));
      return {
        scale: matrix.a,
        shift: matrix.f,
        opacity: Number(from?.opacity),
        duration: effect?.getTiming().duration,
        easing: effect?.getTiming().easing,
      };
    };
    const high = mount(LOOKUP);
    await userEvent.type(control(high), "1");
    const start = entrance(high);
    expect(start.scale).toBeCloseTo(0.96, 5);
    // The shift is applied inside the scale: 6px at .96.
    expect(start.shift).toBeCloseTo(-6 * 0.96, 5);
    expect(start.opacity).toBe(0);
    expect(start.duration).toBe(20000);
    expect(start.easing).toBe("cubic-bezier(0.1, 0.2, 0.3, 0.4)");
    expect(getComputedStyle(popup(high)).transformOrigin.split(" ")[1]).toBe(
      "0px",
    );
    document.body.replaceChildren();
    const low = mount(
      `<div style="position: fixed; bottom: 40px; left: 0; right: 0">${LOOKUP}</div>`,
    ).querySelector("swell-lookup") as SwellLookup;
    await userEvent.type(control(low), "1");
    expect(entrance(low).shift).toBeCloseTo(6 * 0.96, 5);
  });

  it("opens at once under reduced motion", async () => {
    configure({ motion: { duration: { base: "0ms" } } });
    const el = mount(LOOKUP);
    await userEvent.type(control(el), "1");
    expect(popup(el).getAnimations()).toHaveLength(0);
  });

  it("shows its list above a container that clips", async () => {
    const box = mount(
      `<div style="overflow: hidden; height: 60px">${LOOKUP}</div>`,
    );
    const el = box.querySelector("swell-lookup") as SwellLookup;
    await userEvent.type(control(el), "1");
    rest(el);
    const rect = popup(el).getBoundingClientRect();
    expect(rect.bottom).toBeGreaterThan(box.getBoundingClientRect().bottom);
    expect(
      document
        .elementFromPoint(rect.left + 20, rect.bottom - 20)
        ?.closest("swell-lookup-option"),
    ).not.toBeNull();
  });
});

describe("swell-lookup keyboard", () => {
  const active = (el: Element) => {
    const id = control(el).getAttribute("aria-activedescendant");
    return id ? document.getElementById(id) : null;
  };

  it("moves through the suggestions with the arrows, around the ends, past disabled ones", async () => {
    const el = mount(LOOKUP);
    const [first, second] = options(el);
    await userEvent.type(control(el), "1");
    expect(active(el)).toBeNull();
    await userEvent.keyboard("{ArrowDown}");
    expect(active(el)).toBe(first);
    expect(first?.matches(":state(focused)")).toBe(true);
    expect(first?.getAttribute("aria-selected")).toBe("true");
    await userEvent.keyboard("{ArrowDown}");
    expect(active(el)).toBe(second);
    expect(first?.matches(":state(focused)")).toBe(false);
    expect(first?.getAttribute("aria-selected")).toBe("false");
    await userEvent.keyboard("{ArrowDown}");
    expect(active(el)).toBe(first);
    await userEvent.keyboard("{ArrowUp}");
    expect(active(el)).toBe(second);
    expect(document.activeElement).toBe(control(el));
    expect(control(el).value).toBe("1");
  });

  it("starts from the last suggestion with the up arrow", async () => {
    const el = mount(LOOKUP);
    await userEvent.type(control(el), "1");
    await userEvent.keyboard("{ArrowUp}");
    expect(active(el)).toBe(options(el)[1]);
  });

  it("opens the list on the down arrow at the first suggestion, and on Alt+Down at none", async () => {
    const el = mount(LOOKUP);
    control(el).focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(isOpen(el)).toBe(true);
    expect(active(el)).toBe(options(el)[0]);
    await userEvent.keyboard("{Escape}");
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    expect(isOpen(el)).toBe(true);
    expect(active(el)).toBeNull();
  });

  it("leaves the arrows to the input without a list", async () => {
    const el = mount('<swell-lookup label="Address"></swell-lookup>');
    control(el).focus();
    const keydown = vi.fn((event: KeyboardEvent) => event.defaultPrevented);
    el.addEventListener("keydown", keydown);
    await userEvent.keyboard("{ArrowDown}");
    expect(keydown).toHaveReturnedWith(false);
  });

  it("leaves the caret keys to the text and points at no suggestion after them", async () => {
    const el = mount(LOOKUP);
    await userEvent.type(control(el), "16");
    for (const key of ["{ArrowLeft}", "{ArrowRight}", "{Home}", "{End}"]) {
      await userEvent.keyboard("{ArrowDown}");
      expect(active(el)).not.toBeNull();
      await userEvent.keyboard(key);
      expect(active(el)).toBeNull();
      expect(options(el)[0]?.matches(":state(focused)")).toBe(false);
    }
    const keydown = vi.fn((event: KeyboardEvent) => event.defaultPrevented);
    el.addEventListener("keydown", keydown);
    await userEvent.keyboard("{Home}{ArrowLeft}");
    expect(keydown).not.toHaveReturnedWith(true);
    expect(isOpen(el)).toBe(true);
  });

  it("points at no suggestion after typing", async () => {
    const el = mount(LOOKUP);
    await userEvent.type(control(el), "1");
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("6");
    expect(active(el)).toBeNull();
    expect(control(el).hasAttribute("aria-activedescendant")).toBe(false);
  });

  it("points at no suggestion when the host replaces them", async () => {
    const el = mount(LOOKUP);
    await userEvent.type(control(el), "1");
    await userEvent.keyboard("{ArrowDown}");
    list(el).innerHTML =
      "<swell-lookup-option>16 Main St</swell-lookup-option>";
    await tick();
    expect(active(el)).toBeNull();
    expect(control(el).hasAttribute("aria-activedescendant")).toBe(false);
    await userEvent.keyboard("{ArrowDown}");
    expect(active(el)?.textContent).toBe("16 Main St");
  });

  it("keeps pointing at a suggestion that stays when others are added", async () => {
    const el = mount(LOOKUP);
    await userEvent.type(control(el), "1");
    await userEvent.keyboard("{ArrowDown}");
    list(el).insertAdjacentHTML(
      "beforeend",
      "<swell-lookup-option>16 Main St</swell-lookup-option>",
    );
    await tick();
    expect(active(el)).toBe(options(el)[0]);
  });

  it("chooses the suggestion it points at on Enter, through its click, without sending the form", async () => {
    const form = mount<HTMLFormElement>(
      `<form>${LOOKUP}<button type="submit">Pay</button></form>`,
    );
    const submit = vi.fn((event: Event) => event.preventDefault());
    form.addEventListener("submit", submit);
    const el = form.querySelector("swell-lookup") as SwellLookup;
    const clicked = vi.fn();
    options(el)[1]?.addEventListener("click", clicked);
    await userEvent.type(control(el), "1");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    expect(clicked).toHaveBeenCalledOnce();
    expect(isOpen(el)).toBe(false);
    expect(control(el).hasAttribute("aria-activedescendant")).toBe(false);
    await tick();
    expect(control(el).value).toBe("1 Apple Park Way");
    expect(submit).not.toHaveBeenCalled();
  });

  it("sends the form on Enter while it points at no suggestion", async () => {
    const form = mount<HTMLFormElement>(
      `<form>${LOOKUP}<button type="submit">Pay</button></form>`,
    );
    const submit = vi.fn((event: Event) => event.preventDefault());
    form.addEventListener("submit", submit);
    const el = form.querySelector("swell-lookup") as SwellLookup;
    await userEvent.type(control(el), "1");
    await userEvent.keyboard("{Enter}");
    expect(submit).toHaveBeenCalledOnce();
  });

  it("points at no suggestion after Escape", async () => {
    const el = mount(LOOKUP);
    await userEvent.type(control(el), "1");
    await userEvent.keyboard("{ArrowDown}{Escape}");
    expect(isOpen(el)).toBe(false);
    expect(active(el)).toBeNull();
    expect(options(el)[0]?.matches(":state(focused)")).toBe(false);
  });

  it("leaves Escape to the page while the list is closed", async () => {
    const el = mount(LOOKUP);
    control(el).focus();
    const keydown = vi.fn((event: KeyboardEvent) => event.defaultPrevented);
    el.addEventListener("keydown", keydown);
    await userEvent.keyboard("{Escape}");
    expect(keydown).toHaveReturnedWith(false);
  });

  it("moves on with Tab and Shift+Tab and closes the list", async () => {
    const before = mount('<input aria-label="Name">');
    const el = mount(LOOKUP);
    const after = mount('<input aria-label="City">');
    await userEvent.type(control(el), "1");
    await userEvent.tab();
    expect(document.activeElement).toBe(after);
    expect(isOpen(el)).toBe(false);
    control(el).focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(isOpen(el)).toBe(true);
    await userEvent.tab({ shift: true });
    expect(document.activeElement).toBe(before);
    expect(isOpen(el)).toBe(false);
  });
});

describe("swell-lookup action", () => {
  const MANUAL =
    '<button slot="action" type="button">Enter the address manually</button>';
  const withAction = (listed = ADDRESSES) =>
    `<swell-lookup label="Address">${listed}${MANUAL}</swell-lookup>`;
  const action = (el: Element) =>
    el.querySelector('[slot="action"]') as HTMLButtonElement;
  /** WebKit, as Safari by default, leaves native buttons out of the Tab order. */
  const tabsToButtons = !(
    /AppleWebKit/.test(navigator.userAgent) &&
    !/Chrome|Firefox/.test(navigator.userAgent)
  );
  /** Moves the focus from the input to the action as Tab does where Tab reaches buttons. */
  const tabToAction = async (el: Element) => {
    if (tabsToButtons) await userEvent.tab();
    else action(el).focus();
  };

  it("draws the action as a full-width row at the end of the list", async () => {
    const el = mount(withAction());
    await userEvent.type(control(el), "1");
    rest(el);
    const row = action(el);
    const style = getComputedStyle(row);
    const box = row.getBoundingClientRect();
    const inner = popup(el).getBoundingClientRect();
    expect(box.width).toBeCloseTo(inner.width - 2, 0);
    expect(box.bottom).toBeCloseTo(inner.bottom - 1, 0);
    expect([style.paddingTop, style.paddingLeft]).toEqual(["12px", "16px"]);
    expect(style.fontWeight).toBe("600");
    expect(style.fontSize).toBe(getComputedStyle(control(el)).fontSize);
    expect(style.textAlign).toBe("start");
    expect(style.color).toBe(probe("var(--swell-color-accent)", "color"));
    expect(style.backgroundColor).toBe(TRANSPARENT);
    expect(style.borderTopWidth).toBe("1px");
    expect(style.borderTopColor).toBe(
      probe("var(--swell-overlay-color-border)", "border-top-color"),
    );
  });

  it("lays its list out as a menu with select.list.appearance at menu, its action a rounded row too", async () => {
    configure({ components: { select: { list: { appearance: "menu" } } } });
    const el = mount(withAction());
    await userEvent.type(control(el), "1");
    rest(el);
    expect(el.matches(":state(menu)")).toBe(true);
    expect(getComputedStyle(popup(el)).paddingTop).toBe("6px");
    const [suggestion] = options(el);
    expect(getComputedStyle(suggestion as Element).borderTopLeftRadius).toBe(
      "6px",
    );
    const style = getComputedStyle(action(el));
    expect([
      style.paddingLeft,
      style.borderTopLeftRadius,
      style.minHeight,
    ]).toEqual(["10px", "6px", "44px"]);
  });

  it("shows the action only with a suggestion, so the host keeps it in the field", async () => {
    const el = mount(withAction("<swell-lookup-list></swell-lookup-list>"));
    await userEvent.type(control(el), "zz");
    expect(isOpen(el)).toBe(false);
    list(el).innerHTML =
      "<swell-lookup-option disabled>No addresses match</swell-lookup-option>";
    await expect.poll(() => isOpen(el)).toBe(true);
    rest(el);
    expect(action(el).getBoundingClientRect().height).toBeGreaterThan(0);
  });

  it("brings the focus back to the input when the suggestions go while the action has it", async () => {
    const el = mount(withAction());
    await userEvent.type(control(el), "1");
    action(el).focus();
    list(el).replaceChildren();
    await expect.poll(() => isOpen(el)).toBe(false);
    expect(document.activeElement).toBe(control(el));
  });

  it("keeps no room for a hidden action", async () => {
    const full = mount(withAction());
    action(full).hidden = true;
    await userEvent.type(control(full), "1");
    rest(full);
    expect(action(full).getBoundingClientRect().height).toBe(0);
  });

  it("takes in a suggestion the host hides or shows", async () => {
    const el = mount(withAction());
    await userEvent.type(control(el), "1");
    expect(isOpen(el)).toBe(true);
    for (const option of options(el)) (option as HTMLElement).hidden = true;
    await expect.poll(() => isOpen(el)).toBe(false);
    // The user typed and the field keeps the focus, so the suggestion shown again is a result that arrives.
    (options(el)[0] as HTMLElement).hidden = false;
    await expect.poll(() => isOpen(el)).toBe(true);
    const full = mount(LOOKUP);
    await userEvent.type(control(full), "1");
    await userEvent.keyboard("{ArrowDown}");
    (options(full)[0] as HTMLElement).hidden = true;
    await tick();
    expect(control(full).hasAttribute("aria-activedescendant")).toBe(false);
  });

  it("draws a disabled action dimmed, without the pointer's highlight", async () => {
    const el = mount(withAction());
    action(el).disabled = true;
    await userEvent.type(control(el), "1");
    rest(el);
    await userEvent.hover(action(el), { force: true });
    for (const animation of action(el).getAnimations()) animation.finish();
    const style = getComputedStyle(action(el));
    expect(style.backgroundColor).toBe(TRANSPARENT);
    expect(style.cursor).toBe("not-allowed");
    expect(style.opacity).toBe("0.5");
  });

  it("highlights the action under the pointer", async () => {
    const el = mount(withAction());
    await userEvent.type(control(el), "1");
    rest(el);
    await userEvent.hover(action(el));
    for (const animation of action(el).getAnimations()) animation.finish();
    expect(getComputedStyle(action(el)).backgroundColor).toBe(
      probe("var(--swell-color-secondary-background)"),
    );
  });

  it("is reached with Tab, keeps the list open, and shows its focus", async () => {
    const el = mount(withAction());
    const after = mount('<input aria-label="City">');
    await userEvent.type(control(el), "1");
    await tabToAction(el);
    expect(document.activeElement).toBe(action(el));
    expect(isOpen(el)).toBe(true);
    const style = getComputedStyle(action(el));
    expect(style.outlineStyle).toBe("solid");
    expect(style.outlineColor).toBe(probe("var(--swell-focus-color)", "color"));
    await userEvent.tab({ shift: true });
    expect(document.activeElement).toBe(control(el));
    expect(isOpen(el)).toBe(true);
    await tabToAction(el);
    await userEvent.tab();
    expect(document.activeElement).toBe(after);
    expect(isOpen(el)).toBe(false);
  });

  it("closes the list on a click, without writing into the input", async () => {
    const el = mount(withAction());
    const clicked = vi.fn();
    action(el).addEventListener("click", clicked);
    await userEvent.type(control(el), "16");
    await userEvent.click(action(el));
    await tick();
    expect(clicked).toHaveBeenCalledOnce();
    expect(control(el).value).toBe("16");
    expect(isOpen(el)).toBe(false);
    expect(document.activeElement).toBe(control(el));
  });

  it("brings the focus back to the input when the action is pressed from the keyboard", async () => {
    const el = mount(withAction());
    await userEvent.type(control(el), "16");
    await tabToAction(el);
    await userEvent.keyboard("{Enter}");
    expect(isOpen(el)).toBe(false);
    expect(document.activeElement).toBe(control(el));
  });

  it("leaves the focus where the host's handler moves it", async () => {
    const el = mount(withAction());
    const form = mount('<input aria-label="Street">');
    action(el).addEventListener("click", () => form.focus());
    await userEvent.type(control(el), "16");
    await tabToAction(el);
    await userEvent.keyboard("{Enter}");
    expect(document.activeElement).toBe(form);
    expect(isOpen(el)).toBe(false);
  });
});

describe("swell-lookup focus and updates", () => {
  const MANUAL =
    '<button slot="action" type="button">Enter the address manually</button>';
  const WITH_ACTION = `<swell-lookup label="Address">${ADDRESSES}${MANUAL}</swell-lookup>`;
  const action = (el: Element) =>
    el.querySelector('[slot="action"]') as HTMLButtonElement;
  /** Five predictions with hints overflow the list's 320px, as a place search returns them. */
  const MANY = `<swell-lookup-list>${Array.from(
    { length: 5 },
    (_, index) =>
      `<swell-lookup-option hint="City ${index}, CA">${index} Main St</swell-lookup-option>`,
  ).join("")}</swell-lookup-list>`;

  it("keeps the list open and the focus on the action while results and messages change", async () => {
    const el = mount(WITH_ACTION);
    await userEvent.type(control(el), "1");
    action(el).focus();
    list(el).insertAdjacentHTML(
      "beforeend",
      "<swell-lookup-option>16 Main St</swell-lookup-option>",
    );
    el.setAttribute("error", "Choose an address.");
    el.toggleAttribute("invalid", true);
    await tick();
    expect(isOpen(el)).toBe(true);
    expect(document.activeElement).toBe(action(el));
  });

  it("keeps pointing at the active suggestion as selected through a sync", async () => {
    const el = mount(LOOKUP);
    await userEvent.type(control(el), "1");
    await userEvent.keyboard("{ArrowDown}");
    const [first] = options(el);
    list(el).insertAdjacentHTML(
      "beforeend",
      "<swell-lookup-option>16 Main St</swell-lookup-option>",
    );
    await tick();
    expect(control(el).getAttribute("aria-activedescendant")).toBe(first?.id);
    expect(first?.matches(":state(focused)")).toBe(true);
    expect(first?.getAttribute("aria-selected")).toBe("true");
  });

  it("writes the label when the host clears the suggestions in its click handler", async () => {
    const el = mount(LOOKUP);
    await userEvent.type(control(el), "1");
    el.addEventListener("click", () => list(el).replaceChildren());
    const change = vi.fn();
    el.addEventListener("change", change);
    await userEvent.click(options(el)[1] as Element);
    await tick();
    expect(control(el).value).toBe("1 Apple Park Way");
    expect(change).toHaveBeenCalledOnce();
  });

  it("fires one change for a choice, and the browser's own change for a later edit", async () => {
    // Above the lookup, where its open list doesn't cover it.
    const other = mount('<input aria-label="City">');
    const el = mount(LOOKUP);
    const change = vi.fn();
    el.addEventListener("change", change);
    await userEvent.type(control(el), "1");
    await userEvent.click(options(el)[0] as Element);
    await tick();
    await userEvent.click(other);
    expect(change).toHaveBeenCalledOnce();
    await userEvent.type(control(el), "!");
    await userEvent.click(other);
    expect(change).toHaveBeenCalledTimes(2);
  });

  it("moves Tab past an overflowing list: to the action, or on to the next field", async () => {
    for (const action of [MANUAL, ""]) {
      const el = mount(
        `<swell-lookup label="Address">${MANY}${action}</swell-lookup>`,
      );
      const after = mount('<input aria-label="City">');
      await userEvent.type(control(el), "1");
      rest(el);
      expect(popup(el).scrollHeight).toBeGreaterThan(popup(el).clientHeight);
      await userEvent.tab();
      expect(el.shadowRoot?.activeElement ?? null).toBeNull();
      if (!action) expect(document.activeElement).toBe(after);
      document.body.replaceChildren();
    }
  });

  it("keeps a scrolled list from scrolling the page", async () => {
    const el = mount(`<swell-lookup label="Address">${MANY}</swell-lookup>`);
    await userEvent.type(control(el), "1");
    expect(getComputedStyle(popup(el)).overscrollBehaviorY).toBe("contain");
  });

  it("brings the focus back to the input after the action in a host's shadow root", async () => {
    const host = mount("<div></div>");
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = WITH_ACTION;
    const el = root.querySelector("swell-lookup") as SwellLookup;
    await userEvent.type(control(el), "16");
    action(el).focus();
    action(el).click();
    await tick();
    expect(isOpen(el)).toBe(false);
    expect(root.activeElement).toBe(control(el));
  });

  it("keeps the focus in the field after a pick with the pointer while the action had focus", async () => {
    const el = mount(WITH_ACTION);
    await userEvent.type(control(el), "1");
    action(el).focus();
    await userEvent.click(options(el)[0] as Element);
    await tick();
    expect(control(el).value).toBe("1600 Amphitheatre Pkwy");
    expect(document.activeElement).toBe(control(el));
  });

  it("closes the list on Escape from the action and brings the focus back to the input", async () => {
    const el = mount(WITH_ACTION);
    await userEvent.type(control(el), "1");
    action(el).focus();
    const keydown = vi.fn((event: KeyboardEvent) => event.defaultPrevented);
    document.addEventListener("keydown", keydown);
    try {
      await userEvent.keyboard("{Escape}");
    } finally {
      document.removeEventListener("keydown", keydown);
    }
    expect(isOpen(el)).toBe(false);
    expect(document.activeElement).toBe(control(el));
    expect(keydown).toHaveReturnedWith(true);
  });

  it("closes the list on Alt+Up", async () => {
    const el = mount(LOOKUP);
    await userEvent.type(control(el), "1");
    await userEvent.keyboard("{Alt>}{ArrowUp}{/Alt}");
    expect(isOpen(el)).toBe(false);
  });

  it("opens fully with an easing the browser can't animate", async () => {
    configure({ motion: { easing: "not-an-easing" } });
    const el = mount(LOOKUP);
    await userEvent.type(control(el), "1");
    expect(isOpen(el)).toBe(true);
    expect(control(el).getAttribute("aria-expanded")).toBe("true");
  });

  it("draws no divider above the action when every suggestion is hidden", async () => {
    const el = mount(WITH_ACTION);
    for (const option of options(el)) option.hidden = true;
    await userEvent.type(control(el), "1");
    rest(el);
    expect(getComputedStyle(action(el)).borderTopWidth).toBe("0px");
  });

  it("takes in a list moved between two lookups", async () => {
    const one = mount(LOOKUP);
    const two = mount('<swell-lookup label="Billing address"></swell-lookup>');
    const moved = list(one);
    two.append(moved);
    await tick();
    one.append(moved);
    await tick();
    await userEvent.type(control(one), "1");
    expect(isOpen(one)).toBe(true);
    moved.replaceChildren();
    await expect.poll(() => isOpen(one)).toBe(false);
  });

  it("opens only while it has a list, so its input is a combobox whenever the list shows", async () => {
    const el = mount(`<swell-lookup label="Address">${MANUAL}</swell-lookup>`);
    await userEvent.type(control(el), "zz");
    expect(isOpen(el)).toBe(false);
  });

  it("shows the host's hint content in place of its hint text", async () => {
    mount(
      '<swell-lookup label="Address" hint="Start typing"><swell-lookup-list></swell-lookup-list><span slot="hint">Or <b>enter it by hand</b></span></swell-lookup>',
    );
    await expect
      .element(page.getByRole("combobox", { name: "Address" }))
      .toHaveAccessibleDescription("Or enter it by hand");
  });

  it("draws no divider above the first suggestion on show, also when the first one hides", async () => {
    const el = mount(LOOKUP);
    const [first, second] = el.querySelectorAll("swell-lookup-option");
    expect(getComputedStyle(first as Element).borderTopStyle).toBe("none");
    expect(getComputedStyle(second as Element).borderTopStyle).toBe("solid");
    (first as HTMLElement).hidden = true;
    await new Promise((resolve) => setTimeout(resolve));
    expect(getComputedStyle(second as Element).borderTopStyle).toBe("none");
  });
});
