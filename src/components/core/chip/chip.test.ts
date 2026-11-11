import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import { mount, probe, tabFromField } from "../../../testing/probe.ts";
import type { SwellChip } from "./chip.ts";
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

  it("fires one remove on a double click", async () => {
    const el = settled(CHIP);
    const removed = vi.fn();
    el.addEventListener("remove", removed);
    await userEvent.dblClick(
      page.getByRole("button", { name: "Remove WELCOME10" }),
    );
    expect(removed).toHaveBeenCalledTimes(1);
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

  it("is 32px high with a 13px/700 label tracked 0.03em", () => {
    const style = getComputedStyle(mount(CHIP));
    expect(style.height).toBe("32px");
    expect([style.fontSize, style.fontWeight]).toEqual(["13px", "700"]);
    expect(parseFloat(style.letterSpacing)).toBeCloseTo(0.39, 2);
    expect(style.borderTopLeftRadius).toBe("999px");
  });

  it("is a pill whatever the configuration says", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    configure({
      border: { radius: "0px" },
      components: { chip: { border: { radius: "0px" } } },
    } as never);
    expect(String(warn.mock.calls[0]?.[0])).toContain("components.chip.border");
    expect(getComputedStyle(mount(CHIP)).borderTopLeftRadius).toBe("999px");
    warn.mockRestore();
  });

  it("takes the text of a medium chip from font.caption.size", () => {
    configure({ font: { caption: { size: "15px" } } });
    expect(getComputedStyle(mount(CHIP)).fontSize).toBe("15px");
  });

  it.each([
    ["xsmall", 24, 11, 8],
    ["small", 28, 12, 10],
    ["medium", 32, 13, 12],
    ["large", 36, 14, 14],
    ["xlarge", 40, 16, 16],
  ])(
    "takes size %s: %spx high with a %spx label %spx from the start, and a remove button as high as the chip",
    (size, height, text, start) => {
      const el = settled(
        `<swell-chip size="${size}" remove-label="Remove WELCOME10">${TAG}WELCOME10</swell-chip>`,
      );
      const chip = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      expect(chip.height).toBe(height);
      expect(style.fontSize).toBe(`${text}px`);
      expect(style.columnGap).toBe(`${text - 7}px`);
      const icon = (
        el.querySelector("svg") as SVGElement
      ).getBoundingClientRect();
      expect([icon.width, icon.left - chip.left - 1]).toEqual([
        text + 2,
        start,
      ]);
      const button = remove(el).getBoundingClientRect();
      expect([button.width, button.height]).toEqual([height, height]);
      const cross = (
        remove(el).querySelector("svg") as SVGElement
      ).getBoundingClientRect();
      expect(cross.width).toBe(text + 2);
      // The × sits in the middle of the chip's round end.
      expect(chip.right - (cross.left + cross.right) / 2).toBeCloseTo(
        height / 2,
        1,
      );
    },
  );

  it("takes its colors from the chip tokens", () => {
    configure({
      components: {
        chip: {
          color: {
            background: "#101010",
            foreground: "#202020",
            border: "#303030",
            accent: "#404040",
          },
        },
      },
    });
    const el = mount(CHIP);
    const style = getComputedStyle(el);
    expect([
      style.backgroundColor,
      style.color,
      style.borderTopColor,
      getComputedStyle(remove(el)).color,
    ]).toEqual([
      "rgb(16, 16, 16)",
      "rgb(32, 32, 32)",
      "rgb(48, 48, 48)",
      "rgb(64, 64, 64)",
    ]);
  });

  it("drops the button's name with remove-label", () => {
    const el = mount(CHIP);
    el.removeAttribute("remove-label");
    expect(remove(el).hasAttribute("aria-label")).toBe(false);
  });

  it("keeps the focus off its remove button and fires nothing when its text is clicked", async () => {
    const el = settled(CHIP);
    const removed = vi.fn();
    el.addEventListener("remove", removed);
    await userEvent.click(page.getByText("WELCOME10", { exact: true }));
    expect(el.shadowRoot?.activeElement ?? null).toBeNull();
    await userEvent.keyboard("{Enter}");
    expect(removed).not.toHaveBeenCalled();
  });

  it("draws a remove button as high as the chip with a 15px × in the accent, at the chip's end", () => {
    const el = settled(CHIP);
    const button = remove(el).getBoundingClientRect();
    expect([button.width, button.height]).toEqual([32, 32]);
    const icon = (
      remove(el).querySelector("svg") as SVGElement
    ).getBoundingClientRect();
    expect([icon.width, icon.height]).toEqual([15, 15]);
    expect(getComputedStyle(remove(el)).color).toBe(
      probe("var(--swell-color-secondary-foreground)", "color"),
    );
    expect(el.getBoundingClientRect().right).toBeCloseTo(button.right, 1);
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
  describe("disabled", () => {
    it.each([
      [
        "its own attribute",
        CHIP.replace("<swell-chip ", "<swell-chip disabled "),
      ],
      ["a disabled fieldset", `<fieldset disabled>${CHIP}</fieldset>`],
    ])("disables its remove button by %s", async (_, html) => {
      tabFromField();
      const host = mount(html);
      const el = (
        host.localName === "swell-chip"
          ? host
          : host.querySelector("swell-chip")
      ) as HTMLElement;
      const removed = vi.fn();
      el.addEventListener("remove", removed);
      expect(remove(el).disabled).toBe(true);
      expect(el.matches(":disabled")).toBe(true);
      remove(el).click();
      remove(el).dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await userEvent.tab();
      expect(el.shadowRoot?.activeElement).toBeNull();
      expect(removed).not.toHaveBeenCalled();
      for (const animation of el.getAnimations()) animation.finish();
      expect(getComputedStyle(remove(el)).opacity).toBe("0.5");
      expect(getComputedStyle(el).opacity).toBe("1");
    });

    it("fires remove again once enabled", async () => {
      const fieldset = mount(`<fieldset disabled>${CHIP}</fieldset>`);
      const el = fieldset.querySelector("swell-chip") as HTMLElement;
      const removed = vi.fn();
      el.addEventListener("remove", removed);
      (fieldset as HTMLFieldSetElement).disabled = false;
      expect(remove(el).disabled).toBe(false);
      await userEvent.click(
        page.getByRole("button", { name: "Remove WELCOME10" }),
      );
      expect(removed).toHaveBeenCalledTimes(1);
    });

    it("reflects disabled as a property", () => {
      const el = mount<SwellChip>(CHIP);
      el.disabled = true;
      expect(el.hasAttribute("disabled")).toBe(true);
      expect(remove(el).disabled).toBe(true);
      el.disabled = false;
      expect(remove(el).disabled).toBe(false);
    });
  });
});
