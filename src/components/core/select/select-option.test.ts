import { afterEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import { mount, probe } from "../../../testing/probe.ts";
import type { SwellSelect } from "./select.ts";
import type { SwellSelectOption } from "./select-option.ts";
import "./select.ts";

const ACCENT = "rgb(58, 102, 245)";
const FLAG =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='20' height='14'><rect width='20' height='14' fill='%233a66f5'/></svg>";

const COUNTRY = `
  <swell-select label="Country" value="US">
    <swell-select-option value="US"><img slot="start" src="${FLAG}" alt="">United States</swell-select-option>
    <swell-select-option value="CA" hint="Duties included">Canada</swell-select-option>
    <swell-select-option value="MX" disabled>Mexico</swell-select-option>
  </swell-select>`;

const options = (select: Element) => [
  ...select.querySelectorAll<SwellSelectOption>("swell-select-option"),
];
const part = (element: Element, name: string) =>
  element.shadowRoot?.querySelector(`.${name}`) as HTMLElement;
const settle = (element: Element) => {
  for (const node of [
    element,
    ...(element.shadowRoot?.querySelectorAll("*") ?? []),
  ])
    for (const animation of node.getAnimations()) animation.finish();
};

/** Mounts the select and opens its list, with its entrance finished, so boxes are measured at rest. */
async function open(): Promise<SwellSelectOption[]> {
  const select = mount<SwellSelect>(COUNTRY);
  await userEvent.click(page.getByRole("combobox", { name: "Country" }));
  settle(select);
  return options(select);
}

afterEach(() => {
  document.body.replaceChildren();
  configure({});
});

describe("swell-select-option", () => {
  it("draws an svg in its start at 15px in the quiet color", () => {
    const option = mount(
      '<swell-select-option><svg slot="start" viewBox="0 0 24 24"></svg>Canada</swell-select-option>',
    );
    const style = getComputedStyle(option.querySelector("svg") as SVGElement);
    expect([style.width, style.height]).toEqual(["15px", "15px"]);
    expect(style.color).toBe(
      probe("var(--swell-color-secondary-foreground)", "color"),
    );
  });

  it("takes its label from its text, without the comments a framework leaves", () => {
    const option = mount("<swell-select-option></swell-select-option>");
    option.append(
      document.createComment("?lit$123$"),
      document.createTextNode(" Canada "),
      document.createComment(""),
    );
    const icon = document.createElement("span");
    icon.slot = "start";
    icon.textContent = "flag";
    option.prepend(icon);
    expect((option as SwellSelectOption).label).toBe("Canada");
  });

  it("lays options out like the prototype", async () => {
    const [first, second] = await open();
    const style = getComputedStyle(first as Element);
    expect([
      style.paddingTop,
      style.paddingInlineStart,
      style.columnGap,
      style.borderTopLeftRadius,
    ]).toEqual(["12px", "16px", "12px", "0px"]);
    expect((first as Element).getBoundingClientRect().height).toBeCloseTo(
      45,
      0,
    );
    expect(getComputedStyle(first as Element).borderTopWidth).toBe("0px");
    expect(getComputedStyle(second as Element).borderTopWidth).toBe("1px");
    expect(getComputedStyle(second as Element).borderTopColor).toBe(
      probe("var(--swell-color-border)", "border-top-color"),
    );
  });

  it("starts the label at the padding when it has no start", async () => {
    const [, canada] = await open();
    const option = (canada as Element).getBoundingClientRect();
    const label = part(canada as Element, "label").getBoundingClientRect();
    expect(label.left - option.left).toBeCloseTo(16, 1);
  });

  it("lays options out as a menu with select.list.appearance at menu: rounded rows inside the list's padding, without dividers", async () => {
    configure({ components: { select: { list: { appearance: "menu" } } } });
    const [first, second] = await open();
    const select = document.querySelector("swell-select") as SwellSelect;
    expect(select.matches(":state(menu)")).toBe(true);
    expect(getComputedStyle(part(select, "list")).paddingTop).toBe("6px");
    const style = getComputedStyle(second as Element);
    expect([
      style.paddingTop,
      style.paddingInlineStart,
      style.borderTopWidth,
      style.borderTopLeftRadius,
    ]).toEqual(["5.5px", "10px", "0px", "6px"]);
    expect(
      (second as Element).getBoundingClientRect().height,
    ).toBeGreaterThanOrEqual(44);
    expect((first as Element).getBoundingClientRect().height).toBe(44);
  });

  it("aligns its start and its check with the first line", async () => {
    const [, canada] = await open();
    const root = (canada as Element).shadowRoot as ShadowRoot;
    const center = (selector: string) => {
      const rect = (
        root.querySelector(selector) as Element
      ).getBoundingClientRect();
      return (rect.top + rect.bottom) / 2;
    };
    const top = (canada as Element).getBoundingClientRect().top;
    expect(Math.abs(center(".check") - (top + 12 + 10.5))).toBeLessThanOrEqual(
      1,
    );
  });

  it("fills the option under the pointer with the quiet background", async () => {
    const [, canada] = await open();
    await userEvent.hover(canada as Element);
    settle(canada as Element);
    expect(getComputedStyle(canada as Element).backgroundColor).toBe(
      probe("var(--swell-color-secondary-background)"),
    );
  });

  it("outlines and fills the option with the keyboard focus", async () => {
    const [, canada] = await open();
    await userEvent.keyboard("{ArrowDown}");
    settle(canada as Element);
    const style = getComputedStyle(canada as Element);
    expect(style.backgroundColor).toBe(
      probe("var(--swell-color-secondary-background)"),
    );
    expect(style.outlineStyle).toBe("solid");
    expect(style.outlineColor).toBe(
      probe("var(--swell-focus-color)", "outline-color"),
    );
  });

  it("marks the chosen option with a check in the accent", async () => {
    const [united, canada] = await open();
    const check = (option: Element) => getComputedStyle(part(option, "check"));
    expect(check(united as Element).visibility).toBe("visible");
    expect(check(united as Element).color).toBe(ACCENT);
    expect(check(canada as Element).visibility).toBe("hidden");
  });

  it("shows the hint as a caption from text", async () => {
    const [, canada] = await open();
    const hint = getComputedStyle(part(canada as Element, "hint"));
    expect(hint.fontSize).toBe("13px");
    expect(hint.color).toBe(
      probe("var(--swell-color-secondary-foreground)", "color"),
    );
  });

  it("fades a disabled option by control.disabled.opacity", async () => {
    const [, , mexico] = await open();
    expect(getComputedStyle(mexico as Element).opacity).toBe("0.5");
    configure({ control: { disabled: { opacity: 0.3 } } });
    expect(getComputedStyle(mexico as Element).opacity).toBe("0.3");
  });

  it("puts the start content before the label", async () => {
    const [united] = await open();
    const image = (united as Element).querySelector("img") as HTMLImageElement;
    expect(image.getBoundingClientRect().right).toBeLessThanOrEqual(
      part(united as Element, "label").getBoundingClientRect().left,
    );
  });
});
