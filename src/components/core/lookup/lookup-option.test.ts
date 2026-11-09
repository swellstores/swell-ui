import { afterEach, describe, expect, it } from "vitest";
import {
  emulatesForcedColors,
  inForcedColors,
  mount,
  probe,
} from "../../../testing/probe.ts";
import {
  SwellOptionElement,
  SwellSelectOption,
} from "../select/select-option.ts";
import "./lookup.ts";
import { activate, SwellLookupOption } from "./lookup-option.ts";

const LOOKUP = `
  <swell-lookup label="Address">
    <swell-lookup-list>
      <swell-lookup-option value="a" hint="Mountain View, CA 94043"><svg slot="start" viewBox="0 0 24 24"></svg>1600 Amphitheatre Pkwy</swell-lookup-option>
      <swell-lookup-option value="b" disabled>1 Apple Park Way</swell-lookup-option>
    </swell-lookup-list>
  </swell-lookup>`;

const options = (el: Element) => [
  ...el.querySelectorAll<SwellLookupOption>("swell-lookup-option"),
];
const part = (option: Element, name: string) =>
  option.shadowRoot?.querySelector(`.${name}`) as HTMLElement;

afterEach(() => document.body.replaceChildren());

describe("swell-lookup-option", () => {
  it("is an option that takes no focus of its own", () => {
    const [first] = options(mount(LOOKUP));
    expect(first).toBeInstanceOf(SwellOptionElement);
    expect(first).not.toBeInstanceOf(SwellSelectOption);
    expect(first?.getAttribute("role")).toBe("option");
    expect(first?.getAttribute("aria-selected")).toBe("false");
    expect(first?.hasAttribute("tabindex")).toBe(false);
    expect(first?.id).not.toBe("");
  });

  it("shows its label, its hint and its start, and no check", () => {
    const [first] = options(mount(LOOKUP));
    const option = first as SwellLookupOption;
    expect(option.label).toBe("1600 Amphitheatre Pkwy");
    expect(option.value).toBe("a");
    expect(part(option, "hint").textContent).toBe("Mountain View, CA 94043");
    expect(getComputedStyle(part(option, "check")).display).toBe("none");
    expect(option.querySelector("svg")?.assignedSlot?.name).toBe("start");
  });

  it("draws an svg in its start at 15px in the quiet color", () => {
    const el = mount(LOOKUP);
    const input = el.querySelector("input") as HTMLInputElement;
    input.focus();
    input.dispatchEvent(new Event("input", { bubbles: true }));
    const icon = options(el)[0]?.querySelector("svg") as SVGElement;
    const style = getComputedStyle(icon);
    expect([style.width, style.height]).toEqual(["15px", "15px"]);
    expect(icon.getBoundingClientRect().width).toBeGreaterThan(0);
    expect(getComputedStyle(icon).color).toBe(
      probe("var(--swell-color-secondary-foreground)", "color"),
    );
  });

  it("marks a disabled option", () => {
    const [, second] = options(mount(LOOKUP));
    expect(second?.getAttribute("aria-disabled")).toBe("true");
    expect(second?.matches(":state(disabled)")).toBe(true);
  });

  it("looks focused while the field points at it", () => {
    const [first] = options(mount(LOOKUP));
    const option = first as SwellLookupOption;
    const idle = getComputedStyle(option).backgroundColor;
    activate(option, true);
    expect(option.matches(":state(focused)")).toBe(true);
    expect(option.getAttribute("aria-selected")).toBe("true");
    expect(getComputedStyle(option).backgroundColor).not.toBe(idle);
    expect(getComputedStyle(option).outlineStyle).toBe("solid");
    activate(option, false);
    expect(option.matches(":state(focused)")).toBe(false);
    expect(option.getAttribute("aria-selected")).toBe("false");
  });

  it("keeps the select option focusable", () => {
    const option = mount("<swell-select-option>Canada</swell-select-option>");
    expect(option.getAttribute("tabindex")).toBe("-1");
  });

  it.skipIf(!emulatesForcedColors)(
    "draws the suggestion it points at in the highlight colors, its hint too, without a backplate",
    () =>
      inForcedColors(() => {
        const [first] = options(mount(LOOKUP));
        activate(first as SwellLookupOption, true);
        const style = getComputedStyle(first as Element);
        expect(style.forcedColorAdjust).toBe("none");
        expect(style.color).toBe(probe("HighlightText", "color"));
        expect(style.backgroundColor).toBe(probe("Highlight"));
        expect(getComputedStyle(part(first as Element, "hint")).color).toBe(
          probe("HighlightText", "color"),
        );
        const icon = first?.querySelector('svg[slot="start"]') as Element;
        expect(getComputedStyle(icon).color).toBe(
          probe("HighlightText", "color"),
        );
        expect(style.outlineColor).toBe(probe("HighlightText", "color"));
      }),
  );
});
