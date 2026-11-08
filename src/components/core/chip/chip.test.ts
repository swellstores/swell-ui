import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import { mount, probe, tabFromField } from "../../../testing/probe.ts";
import "./chip.ts";

const TAG =
  '<svg slot="start" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="7.5" cy="7.5" r=".5"/></svg>';
const CHIP =
  '<swell-chip remove-label="Remove WELCOME10">WELCOME10</swell-chip>';

/** Mounts a chip with its pop finished, so its boxes are at full size. */
const settled = (html: string) => {
  const el = mount(html);
  for (const animation of el.getAnimations()) animation.finish();
  return el;
};
const remove = (el: Element) =>
  el.shadowRoot?.querySelector('[part="remove"]') as HTMLButtonElement;

afterEach(() => {
  document.body.replaceChildren();
  configure({});
});

describe("swell-chip", () => {
  it("names its remove button by remove-label and follows changes", async () => {
    const el = mount(CHIP);
    await expect
      .element(page.getByRole("button", { name: "Remove WELCOME10" }))
      .toBeInTheDocument();
    el.setAttribute("remove-label", "Удалить WELCOME10");
    await expect
      .element(page.getByRole("button", { name: "Удалить WELCOME10" }))
      .toBeInTheDocument();
  });

  it("fires one bubbling remove on a click and stays in the page", async () => {
    const el = mount(CHIP);
    const removed = vi.fn();
    el.parentElement?.addEventListener("remove", removed);
    await userEvent.click(
      page.getByRole("button", { name: "Remove WELCOME10" }),
    );
    expect(removed).toHaveBeenCalledTimes(1);
    expect(el.isConnected).toBe(true);
  });

  it("fires remove on Enter and on Space", async () => {
    const el = mount(CHIP);
    const removed = vi.fn();
    el.addEventListener("remove", removed);
    remove(el).focus();
    await userEvent.keyboard("{Enter}");
    expect(removed).toHaveBeenCalledTimes(1);
    await userEvent.keyboard(" ");
    expect(removed).toHaveBeenCalledTimes(2);
  });

  it("lets Tab reach its remove button, which shows the focus outline", async () => {
    tabFromField();
    const el = mount(CHIP);
    await userEvent.tab();
    expect(el.shadowRoot?.activeElement).toBe(remove(el));
    const style = getComputedStyle(remove(el));
    expect(style.outlineStyle).toBe("solid");
    expect(style.outlineColor).toBe(
      probe("var(--swell-focus-color)", "outline-color"),
    );
  });

  it("passes its focus to the remove button", () => {
    const el = mount(CHIP);
    el.focus();
    expect(el.shadowRoot?.activeElement).toBe(remove(el));
  });

  it("is 28px high with a 12px/700 label tracked 0.03em", () => {
    const style = getComputedStyle(mount(CHIP));
    expect(style.height).toBe("28px");
    expect([style.fontSize, style.fontWeight]).toEqual(["12px", "700"]);
    expect(parseFloat(style.letterSpacing)).toBeCloseTo(0.36, 2);
    expect(style.borderTopLeftRadius).toBe("999px");
  });

  it("takes its colors from the chip tokens", () => {
    const style = getComputedStyle(mount(CHIP));
    expect(style.backgroundColor).toBe(probe("var(--swell-color-background)"));
    expect(style.borderTopColor).toBe(
      probe("var(--swell-color-border)", "border-top-color"),
    );
    expect(style.color).toBe(probe("var(--swell-color-foreground)", "color"));
  });

  it("draws a 24px remove button with a 15px × in the accent, 2px from the end", () => {
    const el = settled(CHIP);
    const button = remove(el).getBoundingClientRect();
    expect([button.width, button.height]).toEqual([24, 24]);
    const icon = (
      remove(el).querySelector("svg") as SVGElement
    ).getBoundingClientRect();
    expect([icon.width, icon.height]).toEqual([15, 15]);
    expect(getComputedStyle(remove(el)).color).toBe(
      probe("var(--swell-color-secondary-foreground)", "color"),
    );
    expect(el.getBoundingClientRect().right - 1 - button.right).toBeCloseTo(
      2,
      0,
    );
  });

  it("draws a start icon at 15px, 6px from the text, 12px from the start", () => {
    const el = settled(
      `<swell-chip remove-label="Remove WELCOME10">${TAG}WELCOME10</swell-chip>`,
    );
    const icon = (
      el.querySelector("svg") as SVGElement
    ).getBoundingClientRect();
    expect([icon.width, icon.height]).toEqual([15, 15]);
    expect(getComputedStyle(el).columnGap).toBe("6px");
    expect(icon.left - el.getBoundingClientRect().left - 1).toBeCloseTo(12, 0);
  });

  it("pops in at the slow duration with the spring", () => {
    configure({ motion: { duration: { slow: "20s" } } });
    const el = mount(CHIP);
    const [pop] = el.getAnimations();
    const effect = pop?.effect as KeyframeEffect | undefined;
    const [from] = effect?.getKeyframes() ?? [];
    expect([from?.opacity, from?.transform]).toEqual(["0", "scale(0.55)"]);
    expect(effect?.getTiming().duration).toBe(20000);
    // A CSS animation keeps its timing function on each keyframe.
    expect(from?.easing).toBe(
      probe("var(--swell-motion-spring)", "animation-timing-function"),
    );
  });

  it("appears at once with motion off", () => {
    configure({ motion: { duration: { slow: "0ms" } } });
    const style = getComputedStyle(mount(CHIP));
    expect(style.opacity).toBe("1");
    expect(style.transform).toBe("none");
  });
});
