import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import { mount, probe } from "../../../testing/probe.ts";
import { SwellCheckbox } from "./checkbox.ts";

const ACCENT = "rgb(58, 102, 245)";

const control = (el: Element) => el.querySelector("input") as HTMLInputElement;
const box = (el: Element) =>
  el.querySelector(".swell-checkbox-box") as HTMLElement;
const part = (el: Element, name: string) =>
  el.querySelector(`.swell-checkbox-${name}`) as HTMLElement;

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

describe("swell-checkbox", () => {
  it("is a checkbox named by its label, toggled by Space and by its label", async () => {
    const el = mount('<swell-checkbox label="Subscribe"></swell-checkbox>');
    const checkbox = page.getByRole("checkbox", { name: "Subscribe" });
    const change = vi.fn();
    el.addEventListener("change", change);
    control(el).focus();
    await userEvent.keyboard(" ");
    expect(control(el).checked).toBe(true);
    await userEvent.click(page.getByText("Subscribe"));
    expect(control(el).checked).toBe(false);
    expect(change).toHaveBeenCalledTimes(2);
    await expect.element(checkbox).toBeInTheDocument();
  });

  it("takes its name from its aria-label while it has no label", () => {
    const el = mount(
      '<swell-checkbox aria-label="Choose TS-01"></swell-checkbox>',
    );
    expect(control(el).getAttribute("aria-label")).toBe("Choose TS-01");
    el.setAttribute("label", "Choose");
    expect(control(el).hasAttribute("aria-label")).toBe(false);
    el.removeAttribute("label");
    expect(control(el).getAttribute("aria-label")).toBe("Choose TS-01");
    el.removeAttribute("aria-label");
    expect(control(el).hasAttribute("aria-label")).toBe(false);
  });

  it("keeps a checked state set before it was connected", () => {
    const el = document.createElement("swell-checkbox");
    el.checked = true;
    document.body.append(el);
    expect(control(el).checked).toBe(true);
    el.checked = false;
    expect(control(el).checked).toBe(false);
  });

  it("keeps a checked state set before it was defined", () => {
    const el = document.createElement("swell-checkbox-later") as SwellCheckbox;
    el.checked = true;
    document.body.append(el);
    customElements.define(
      "swell-checkbox-later",
      class extends SwellCheckbox {},
    );
    expect(control(el).checked).toBe(true);
  });

  it("reflects its states as properties, set before it connects", () => {
    const el = document.createElement("swell-checkbox");
    el.disabled = true;
    el.required = true;
    el.invalid = true;
    el.name = "news";
    document.body.append(el);
    const input = control(el);
    expect([input.disabled, input.required, input.name]).toEqual([
      true,
      true,
      "news",
    ]);
    expect(input.getAttribute("aria-invalid")).toBe("true");
    el.disabled = false;
    expect(input.disabled).toBe(false);
  });

  it("takes part in its form", () => {
    const form = mount<HTMLFormElement>(
      '<form><swell-checkbox label="News" name="news" checked></swell-checkbox></form>',
    );
    const el = form.querySelector("swell-checkbox") as SwellCheckbox;
    expect(new FormData(form).get("news")).toBe("on");
    el.checked = false;
    expect(new FormData(form).has("news")).toBe(false);
    form.reset();
    expect(el.checked).toBe(true);
  });

  it("shows the error and marks the checkbox while invalid", async () => {
    mount(
      '<swell-checkbox label="Accept the terms" error="Accept the terms to continue" invalid required></swell-checkbox>',
    );
    const checkbox = page.getByRole("checkbox", { name: "Accept the terms" });
    await expect.element(checkbox).toHaveAttribute("aria-invalid", "true");
    await expect
      .element(checkbox)
      .toHaveAccessibleDescription("Accept the terms to continue");
  });

  it("leaves the tab order when disabled", async () => {
    const before = mount('<input aria-label="Before">');
    mount('<swell-checkbox label="News" disabled></swell-checkbox>');
    const after = mount('<input aria-label="After">');
    before.focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(after);
  });

  it("keeps its focus outline while invalid, in the danger color", () => {
    const el = mount('<swell-checkbox label="Terms" invalid></swell-checkbox>');
    // Focus from script, not Tab, which skips checkboxes in WebKit; with no pointer use it matches :focus-visible.
    control(el).focus();
    const style = getComputedStyle(box(el));
    expect(style.outlineStyle).toBe("solid");
    expect(style.outlineColor).toBe(
      probe("var(--swell-color-danger)", "outline-color"),
    );
    expect(style.borderTopColor).toBe(
      probe("var(--swell-color-danger)", "border-top-color"),
    );
  });

  it("draws its box from the control and the accent", () => {
    const el = mount<SwellCheckbox>(
      '<swell-checkbox label="News"></swell-checkbox>',
    );
    expect(getComputedStyle(box(el)).borderTopColor).toBe(
      probe("var(--swell-field-color-border)", "border-top-color"),
    );
    expect(getComputedStyle(box(el)).borderTopLeftRadius).toBe("3px");
    el.checked = true;
    for (const animation of box(el).getAnimations()) animation.finish();
    expect(getComputedStyle(box(el)).backgroundColor).toBe(ACCENT);
  });

  it("keeps the checked state in a deep clone", async () => {
    const el = mount<SwellCheckbox>(
      '<swell-checkbox label="News"></swell-checkbox>',
    );
    await userEvent.click(page.getByRole("checkbox", { name: "News" }));
    const clone = el.cloneNode(true) as SwellCheckbox;
    document.body.append(clone);
    expect(clone.checked).toBe(true);
    expect(control(clone).id).not.toBe(control(el).id);
    expect(clone.querySelectorAll("input")).toHaveLength(1);
  });

  it("lets a clone of an untouched checkbox follow its checked attribute", () => {
    const el = mount<SwellCheckbox>(
      "<swell-checkbox checked></swell-checkbox>",
    );
    const clone = el.cloneNode(true) as SwellCheckbox;
    document.body.append(clone);
    clone.removeAttribute("checked");
    expect(clone.checked).toBe(false);
  });

  it("draws a 16px box rounded 3px in its 24px target", () => {
    const el = mount('<swell-checkbox label="Subscribe"></swell-checkbox>');
    const style = getComputedStyle(box(el));
    expect([style.width, style.height, style.borderTopLeftRadius]).toEqual([
      "16px",
      "16px",
      "3px",
    ]);
  });

  it("puts its label 8px from the box", () => {
    const el = mount('<swell-checkbox label="Subscribe"></swell-checkbox>');
    const gap =
      part(el, "label").getBoundingClientRect().left -
      box(el).getBoundingClientRect().right;
    expect(gap).toBeCloseTo(8, 1);
  });

  it("takes its label, its check and more space before the label from its tokens", () => {
    configure({
      components: {
        checkbox: {
          gap: "10px",
          label: { font: { weight: 500 }, color: { foreground: "#101010" } },
          color: { foreground: "#202020" },
        },
      },
    });
    const el = mount<SwellCheckbox>(
      '<swell-checkbox label="Subscribe" checked></swell-checkbox>',
    );
    const label = getComputedStyle(part(el, "label"));
    expect([label.fontWeight, label.color]).toEqual(["500", "rgb(16, 16, 16)"]);
    expect(getComputedStyle(box(el)).color).toBe("rgb(32, 32, 32)");
    const gap =
      part(el, "label").getBoundingClientRect().left -
      box(el).getBoundingClientRect().right;
    expect(gap).toBeCloseTo(10, 1);
  });

  it("lines its hint up with its label", () => {
    const el = mount(
      '<swell-checkbox label="Subscribe" hint="Once a month"></swell-checkbox>',
    );
    const hint = part(el, "hint");
    expect(
      hint.getBoundingClientRect().left +
        parseFloat(getComputedStyle(hint).paddingInlineStart),
    ).toBeCloseTo(part(el, "label").getBoundingClientRect().left, 1);
  });

  it.each([
    ["xsmall", 12, 14, 24, 6, 12],
    ["medium", 14, 16, 24, 8, 13],
    ["xlarge", 18, 20, 28, 12, 17],
  ])(
    "takes its measures from the text of size %s: a %spx label, a %spx box in a %spx target %spx from the label, a %spx hint",
    (size, text, side, target, gap, hint) => {
      const el = mount(
        `<swell-checkbox size="${size}" label="Subscribe" hint="Once a month"></swell-checkbox>`,
      );
      const label = part(el, "label");
      const labelStyle = getComputedStyle(label);
      expect(labelStyle.fontSize).toBe(`${text}px`);
      const square = box(el).getBoundingClientRect();
      expect([square.width, square.height]).toEqual([side, side]);
      const area = control(el).getBoundingClientRect();
      expect([area.width, area.height]).toEqual([target, target]);
      const line = label.getBoundingClientRect();
      expect(line.left - square.right).toBeCloseTo(gap, 1);
      // The box sits on the middle of the label's first line.
      expect(
        line.top +
          parseFloat(labelStyle.paddingTop) +
          parseFloat(labelStyle.lineHeight) / 2,
      ).toBeCloseTo((square.top + square.bottom) / 2, 1);
      expect(getComputedStyle(part(el, "hint")).fontSize).toBe(`${hint}px`);
    },
  );

  it("keeps the box on the middle of the first line under a tall line height", () => {
    configure({ font: { leading: 2 } });
    const el = mount(
      '<swell-checkbox size="xlarge" label="Subscribe"></swell-checkbox>',
    );
    const label = part(el, "label");
    const style = getComputedStyle(label);
    const square = box(el).getBoundingClientRect();
    expect(
      label.getBoundingClientRect().top +
        parseFloat(style.paddingTop) +
        parseFloat(style.lineHeight) / 2,
    ).toBeCloseTo((square.top + square.bottom) / 2, 1);
  });

  it("pops the check with the spring", () => {
    const el = mount('<swell-checkbox label="News"></swell-checkbox>');
    const check = getComputedStyle(box(el).querySelector("svg") as Element);
    expect(timingOf(check, "transform")).toBe(SPRING);
  });

  it("follows a configured spring", () => {
    configure({ motion: { spring: "cubic-bezier(0, 0, 1, 1)" } });
    const el = mount('<swell-checkbox label="News"></swell-checkbox>');
    const check = getComputedStyle(box(el).querySelector("svg") as Element);
    expect(timingOf(check, "transform")).toBe("cubic-bezier(0, 0, 1, 1)");
  });

  it("gives the native control a 24px target", () => {
    const rect = control(
      mount('<swell-checkbox label="News"></swell-checkbox>'),
    ).getBoundingClientRect();
    expect([rect.width, rect.height]).toEqual([24, 24]);
  });

  it("draws the hint and the error from the base font and the quiet color", () => {
    configure({
      font: { family: "Georgia", weight: 300, tracking: 0.05, leading: 2 },
      color: { secondary: { foreground: "#008000" } },
    });
    const el = mount(
      '<swell-checkbox label="A" hint="Optional" error="Required" invalid></swell-checkbox>',
    );
    const hint = getComputedStyle(part(el, "hint"));
    expect(hint.fontFamily).toContain("Georgia");
    expect(hint.fontWeight).toBe("300");
    expect(hint.letterSpacing).toBe("0.65px");
    expect(hint.lineHeight).toBe("26px");
    expect(hint.color).toBe("rgb(0, 128, 0)");
    const error = getComputedStyle(part(el, "error"));
    expect(error.fontFamily).toContain("Georgia");
    expect(error.fontWeight).toBe("600");
  });

  it("takes the hint font from the base font, not from text", () => {
    configure({
      font: { family: "Georgia" },
      components: { text: { font: { family: "Courier" } } },
    });
    // The hint is not text: the component reads the base font.
    const el = mount(
      '<swell-checkbox label="A" hint="Optional"></swell-checkbox>',
    );
    expect(getComputedStyle(part(el, "hint")).fontFamily).toBe("Georgia");
  });
});
