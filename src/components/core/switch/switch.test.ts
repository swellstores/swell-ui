import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import { mount, probe } from "../../../testing/probe.ts";
import type { SwellSwitch } from "./switch.ts";
import "./switch.ts";

const ACCENT = "rgb(58, 102, 245)";

const control = (el: Element) => el.querySelector("input") as HTMLInputElement;
const part = (el: Element, name: string) =>
  el.querySelector(`.swell-switch-${name}`) as HTMLElement;
const track = (el: Element) => part(el, "box");
const thumb = (el: Element) => getComputedStyle(track(el), "::after");

/** Finishes the transitions of the track and its thumb, so the computed style is where they end. */
function settle(el: Element) {
  for (const animation of track(el).getAnimations({ subtree: true }))
    animation.finish();
}

afterEach(() => {
  document.body.replaceChildren();
  configure({});
});

describe("swell-switch", () => {
  it("is a switch named by its label, turned on and off by Space and by its label", async () => {
    const el = mount('<swell-switch label="Sync products"></swell-switch>');
    const change = vi.fn();
    el.addEventListener("change", change);
    control(el).focus();
    await userEvent.keyboard(" ");
    await expect
      .element(page.getByRole("switch", { name: "Sync products" }))
      .toBeChecked();
    await userEvent.click(page.getByText("Sync products"));
    expect(control(el).checked).toBe(false);
    expect(change).toHaveBeenCalledTimes(2);
  });

  it("takes its name from its aria-label without a label", async () => {
    mount('<swell-switch aria-label="Sell TS-01"></swell-switch>');
    await expect
      .element(page.getByRole("switch", { name: "Sell TS-01" }))
      .toBeInTheDocument();
  });

  it("takes part in its form while on", () => {
    const form = mount<HTMLFormElement>(
      '<form><swell-switch name="sync" checked></swell-switch></form>',
    );
    expect(new FormData(form).get("sync")).toBe("on");
  });

  it("draws a 36 by 21px track with a 17px thumb from the 14px text, 4px inside its target", () => {
    const el = mount('<swell-switch label="Sync"></swell-switch>');
    const box = track(el).getBoundingClientRect();
    expect([box.width, box.height]).toEqual([36, 21]);
    expect([thumb(el).width, thumb(el).height]).toEqual(["17px", "17px"]);
    expect(track(el).childElementCount).toBe(0);
    expect(part(el, "target").getBoundingClientRect().height).toBe(29);
  });

  it("grows with the text of its size: 34 by 20px with a 16px thumb at 13px", () => {
    const el = mount('<swell-switch label="Sync" size="small"></swell-switch>');
    const box = track(el).getBoundingClientRect();
    expect([box.width, box.height]).toEqual([34, 20]);
    expect(thumb(el).width).toBe("16px");
  });

  it("puts its label 8px from the track", () => {
    const el = mount('<swell-switch label="Sync"></swell-switch>');
    const gap =
      part(el, "label").getBoundingClientRect().left -
      track(el).getBoundingClientRect().right;
    expect(gap).toBeCloseTo(8, 1);
  });

  it("lines its hint and its error up with its label", () => {
    const el = mount(
      '<swell-switch label="Sync" hint="Hourly" error="Turn it on" invalid></swell-switch>',
    );
    const label = part(el, "label").getBoundingClientRect().left;
    for (const name of ["hint", "error"]) {
      const text = part(el, name);
      expect(
        text.getBoundingClientRect().left +
          parseFloat(getComputedStyle(text).paddingInlineStart),
      ).toBeCloseTo(label, 1);
    }
  });

  it("draws its track off in the field border and on in the accent, with the thumb moved to the end", () => {
    const el = mount<SwellSwitch>('<swell-switch label="Sync"></swell-switch>');
    expect(getComputedStyle(track(el)).backgroundColor).toBe(
      probe("var(--swell-field-color-border)"),
    );
    expect(thumb(el).insetInlineStart).toBe("2px");
    el.checked = true;
    settle(el);
    expect(getComputedStyle(track(el)).backgroundColor).toBe(ACCENT);
    const { insetInlineStart, translate } = thumb(el);
    expect(parseFloat(insetInlineStart)).toBe(track(el).clientWidth - 2);
    expect(translate).toBe("-100%");
  });

  it("draws an invalid switch's track in the danger color while off", () => {
    const el = mount<SwellSwitch>(
      '<swell-switch label="Sync" invalid></swell-switch>',
    );
    expect(getComputedStyle(track(el)).backgroundColor).toBe(
      probe("var(--swell-color-danger)"),
    );
    el.checked = true;
    settle(el);
    expect(getComputedStyle(track(el)).backgroundColor).toBe(ACCENT);
  });

  it("takes its label and more space before it from its own tokens, not the checkbox's", () => {
    configure({
      components: {
        checkbox: { gap: "20px", label: { font: { weight: 700 } } },
        switch: {
          gap: "10px",
          label: { font: { weight: 500 }, color: { foreground: "#101010" } },
        },
      },
    });
    const el = mount('<swell-switch label="Sync"></swell-switch>');
    const label = getComputedStyle(part(el, "label"));
    expect([label.fontWeight, label.color]).toEqual(["500", "rgb(16, 16, 16)"]);
    const gap =
      part(el, "label").getBoundingClientRect().left -
      track(el).getBoundingClientRect().right;
    expect(gap).toBeCloseTo(10, 1);
  });

  it("draws the thumb from its tokens", () => {
    configure({
      components: {
        switch: {
          color: { foreground: "#101010", shadow: "#202020" },
          shadow: "0 2px 4px",
        },
      },
    });
    const el = mount('<swell-switch label="Sync"></swell-switch>');
    expect(thumb(el).backgroundColor).toBe("rgb(16, 16, 16)");
    expect(thumb(el).boxShadow).toBe("rgb(32, 32, 32) 0px 2px 4px 0px");
  });
});
