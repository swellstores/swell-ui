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
    ["0.12", "12%", "+12%", "up"],
    ["-0.4", "40%", "-40%", "down"],
    ["0.034", "3.4%", "+3.4%", "up"],
    ["12.4", "1,240%", "+1,240%", "up"],
    ["0", "0%", "0%", "none"],
    ["-0.0001", "0%", "0%", "none"],
  ])(
    "writes a change of %s as %s with an arrow, and as %s for screen readers",
    (change, seen, said, way) => {
      const el = stat(`change="${change}"`);
      expect(part(el, ".seen").textContent).toBe(seen);
      expect(part(el, ".seen").ariaHidden).toBe("true");
      expect(part(el, ".said").textContent).toBe(said);
      expect(part(el, ".change").dataset.way).toBe(way);
    },
  );

  it("stands the change beside the value, or under it where both don't fit, and the note alone under them", () => {
    const el = stat('value="$48,210" change="0.12" note="1,284 orders"');
    const box = (selector: string) =>
      part(el, selector).getBoundingClientRect();
    el.style.width = "300px";
    expect(box(".change").left).toBe(box(".value").right + 8);
    expect(box(".change").bottom).toBeLessThan(box(".value").bottom);
    expect(box(".note").left).toBe(box(".value").left);
    expect(box(".note").top).toBeGreaterThanOrEqual(box(".value").bottom);
    el.style.width = "100px";
    expect(box(".change").left).toBe(box(".value").left);
    expect(box(".change").top).toBeGreaterThanOrEqual(box(".value").bottom);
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
    "shows no change of %j, and no line without a note",
    (change) => {
      const el = stat(`value="3" change="${change}"`);
      expect(part(el, ".change").checkVisibility()).toBe(false);
      expect(part(el, ".note").checkVisibility()).toBe(false);
    },
  );

  it("draws good news green and bad news red, the arrow and the percent alike, by `good`", () => {
    const color = (attributes: string) => {
      const el = stat(attributes);
      const [arrow, text] = [".change svg", ".seen span"].map(
        (selector) => getComputedStyle(part(el, selector)).color,
      );
      expect(arrow).toBe(text);
      return text;
    };
    const success = probe("#0e7a4d", "color");
    const danger = probe("var(--swell-color-danger)", "color");
    const muted = probe("var(--swell-color-muted)", "color");
    expect(color('change="0.1"')).toBe(success);
    expect(color('change="-0.1"')).toBe(danger);
    expect(color('change="0.1" good="down"')).toBe(danger);
    expect(color('change="-0.1" good="down"')).toBe(success);
    expect(color('change="0.1" good="none"')).toBe(muted);
    expect(color('change="0"')).toBe(muted);
  });
});

describe("swell-stats", () => {
  const group = (width: number, values: string[], attributes = "") =>
    mount(
      `<div style="width: ${width}px"><swell-stats ${attributes}>${values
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

  it("gives an odd last number the whole row where two stand side by side", async () => {
    const el = group(340, ["1", "2", "3", "4"]);
    const wide = (index: number) =>
      (el.children[index] as HTMLElement).offsetWidth > el.clientWidth / 2 + 1;
    await expect.poll(() => rows(el)).toEqual([2, 2]);
    expect(wide(3)).toBe(false);
    (el.children[1] as HTMLElement).hidden = true;
    await expect.poll(() => wide(3)).toBe(true);
    expect(wide(2)).toBe(false);
    (el.parentElement as HTMLElement).style.width = "900px";
    await expect.poll(() => wide(3)).toBe(false);
  });

  it("is a strip without a frame when plain, its first number in line with the page", async () => {
    const el = group(900, ["1", "2"], 'appearance="plain"');
    await expect.poll(() => rows(el)).toEqual([2]);
    const { borderTopWidth, backgroundColor } = getComputedStyle(el);
    expect(borderTopWidth).toBe("0px");
    expect(backgroundColor).toBe(probe("transparent"));
    const [first, second] = [...el.children] as [Element, Element];
    const value = part(first, ".value");
    expect(value.getBoundingClientRect().left).toBe(
      el.getBoundingClientRect().left,
    );
    expect(getComputedStyle(value).fontSize).toBe("17px");
    expect(getComputedStyle(value).fontWeight).toBe("500");
    expect(getComputedStyle(second).borderLeftWidth).toBe("1px");
    expect(getComputedStyle(second).borderTopWidth).toBe("0px");
    el.removeAttribute("appearance");
    expect(getComputedStyle(value).fontSize).toBe("23px");
    expect(getComputedStyle(value).fontWeight).toBe("650");
  });
});
