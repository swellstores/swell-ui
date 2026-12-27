import { afterEach, describe, expect, it } from "vitest";
import { mount, probe } from "../../../testing/probe.ts";
import "./stat.ts";
import "./stats.ts";

const part = (el: Element, selector: string) =>
  el.shadowRoot?.querySelector(selector) as HTMLElement;

const stat = (attributes: string) =>
  mount(`<swell-stat lang="en" ${attributes}></swell-stat>`);

afterEach(() => document.body.replaceChildren());

describe("swell-stat", () => {
  it("shows its label, its value and its note, and what stands in place of the value", () => {
    const el = stat('label="Sales" value="$48,210" note="this month"');
    expect(part(el, ".label").textContent).toBe("Sales");
    expect(part(el, "slot").textContent).toBe("$48,210");
    expect(part(el, ".note").textContent).toBe("this month");
    el.innerHTML = "<b>9</b>";
    expect((part(el, "slot") as HTMLSlotElement).assignedElements()).toEqual([
      el.firstElementChild,
    ]);
    el.setAttribute("value", "$1");
    expect(part(el, "slot").textContent).toBe("$1");
  });

  it.each([
    ["0.12", "+12%", "up"],
    ["-0.4", "-40%", "down"],
    ["0.034", "+3.4%", "up"],
    ["12.4", "+1,240%", "up"],
    ["0", "0%", "none"],
    ["-0.0001", "0%", "none"],
  ])("writes a change of %s as %s", (change, text, way) => {
    const el = stat(`change="${change}"`);
    expect(part(el, ".change").textContent?.trim()).toBe(text);
    expect(part(el, ".change").dataset.way).toBe(way);
  });

  it("writes the change in the language of the page", () => {
    const el = mount('<div lang="de"><swell-stat change="0.034"></swell-stat>');
    expect(
      part(el.firstElementChild as Element, ".change").textContent,
    ).toContain("3,4");
  });

  it("keeps the line of a value that isn't there yet", () => {
    const el = stat('label="Sales"');
    const height = el.getBoundingClientRect().height;
    el.setAttribute("value", "$48,210");
    expect(el.getBoundingClientRect().height).toBe(height);
  });

  it.each(["", "soon", "Infinity"])(
    "shows no line under the value for a change of %j",
    (change) => {
      const el = stat(`value="3" change="${change}"`);
      expect(part(el, ".under").checkVisibility()).toBe(false);
    },
  );

  it("draws the arrow of good news in the success color and of bad news in the danger color, by `good`", () => {
    const color = (attributes: string) =>
      getComputedStyle(part(stat(attributes), ".change svg")).color;
    const success = probe("var(--swell-color-success)", "color");
    const danger = probe("var(--swell-color-danger)", "color");
    const muted = probe("var(--swell-color-muted)", "color");
    expect(getComputedStyle(part(stat('change="0.1"'), ".change")).color).toBe(
      probe("var(--swell-color-foreground)", "color"),
    );
    expect(color('change="0.1"')).toBe(success);
    expect(color('change="-0.1"')).toBe(danger);
    expect(color('change="0.1" good="down"')).toBe(danger);
    expect(color('change="-0.1" good="down"')).toBe(success);
    expect(color('change="0.1" good="none"')).toBe(muted);
    expect(color('change="0"')).toBe(muted);
  });
});

describe("swell-stats", () => {
  const group = (width: number, values: string[]) =>
    mount(
      `<div style="width: ${width}px"><swell-stats>${values
        .map(
          (value) => `<swell-stat label="Sales" value="${value}"></swell-stat>`,
        )
        .join("")}</swell-stats></div>`,
    ).firstElementChild as HTMLElement;
  /** How many stand in each row. */
  const rows = (el: Element) => {
    const counts = new Map<number, number>();
    for (const child of el.children) {
      const top = Math.round(child.getBoundingClientRect().top);
      counts.set(top, (counts.get(top) ?? 0) + 1);
    }
    return [...counts.values()];
  };

  it.each([
    [1200, 4, [4]],
    [600, 4, [2, 2]],
    [600, 3, [3]],
    [340, 4, [2, 2]],
    [600, 5, [3, 2]],
    [1200, 6, [6]],
    [700, 6, [3, 3]],
    [240, 2, [1, 1]],
  ])("in %ipx stands %i as rows of %j", async (width, count, expected) => {
    const el = group(width, Array<string>(count).fill("$1"));
    await expect.poll(() => rows(el)).toEqual(expected);
  });

  it("takes fewer columns for a number that doesn't fit in one, and breaks one that fits nowhere", async () => {
    const wide = group(400, ["$123,456,789,012.50", "$1"]);
    await expect.poll(() => rows(wide)).toEqual([1, 1]);
    const huge = group(240, ["9".repeat(60), "$1"]);
    await expect.poll(() => rows(huge)).toEqual([1, 1]);
    expect(huge.scrollWidth).toBeLessThanOrEqual(huge.clientWidth);
  });

  it("follows its width and its numbers", async () => {
    const el = group(1200, ["1", "2", "3", "4"]);
    await expect.poll(() => rows(el)).toEqual([4]);
    (el.parentElement as HTMLElement).style.width = "400px";
    await expect.poll(() => rows(el)).toEqual([2, 2]);
    el.lastElementChild?.remove();
    el.lastElementChild?.remove();
    await expect.poll(() => rows(el)).toEqual([2]);
    el.firstElementChild?.setAttribute("value", "$123,456,789,012.50");
    await expect.poll(() => rows(el)).toEqual([1, 1]);
  });
});
