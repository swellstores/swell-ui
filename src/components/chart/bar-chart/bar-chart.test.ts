import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { mount } from "../../../testing/probe.ts";
import type { SwellBarChart } from "./bar-chart.ts";
import "./bar-chart.ts";

const MONTHS = [
  { month: "2026-01", sales: 1200, refunds: -200, stores: 600 },
  { month: "2026-02", sales: 1800, refunds: -100, stores: 0 },
  { month: "2026-03", sales: 1500, refunds: null, stores: 900 },
];
const SERIES = [
  { label: "Online", value: "sales" },
  { label: "Stores", value: "stores" },
];

const drawn = () => new Promise((resolve) => setTimeout(resolve));

async function chart(
  properties: Partial<SwellBarChart> = {},
): Promise<SwellBarChart> {
  const el = mount<HTMLElement>(
    '<div lang="en-US" style="width: 600px"><swell-bar-chart aria-label="Sales by month" category="month" value="sales"></swell-bar-chart></div>',
  ).firstElementChild as SwellBarChart;
  Object.assign(el, { rows: MONTHS, ...properties });
  await drawn();
  return el;
}

const all = <T extends Element = SVGPathElement>(
  el: Element,
  selector: string,
) => [...(el.shadowRoot?.querySelectorAll<T>(selector) ?? [])] as T[];
const plot = (el: Element) => all<HTMLElement>(el, ".plot")[0] as HTMLElement;
/** The bars' boxes, in the drawing's px. */
const boxes = (el: Element) => all(el, ".bar").map((bar) => bar.getBBox());

// The mouse still rests where the last test left it, maybe over a chart that this one draws.
beforeEach(() =>
  userEvent.hover(document.documentElement, { position: { x: 1, y: 800 } }),
);
afterEach(() => document.body.replaceChildren());

describe("swell-bar-chart", () => {
  it("draws a bar for each number, as long as its share of the axis", async () => {
    const el = await chart();
    const bars = boxes(el);
    expect(bars).toHaveLength(3);
    expect((bars[0]?.height ?? 0) / (bars[1]?.height ?? 1)).toBeCloseTo(
      1200 / 1800,
      2,
    );
    expect(bars[0]?.width).toBeLessThanOrEqual(40);
  });

  it("puts several series side by side, with room between them", async () => {
    const el = await chart({ series: SERIES });
    const [online, stores] = boxes(el) as [DOMRect, DOMRect];
    expect(all(el, ".bar")).toHaveLength(5);
    expect(stores.x - (online.x + online.width)).toBeCloseTo(2, 1);
    expect(
      all<HTMLElement>(el, ".legend span").map((each) => each.textContent),
    ).toEqual(["Online", "Stores"]);
  });

  it("puts them on each other with stacked, negative numbers under zero", async () => {
    const el = await chart({
      series: [...SERIES, { label: "Refunds", value: "refunds" }],
    });
    el.stacked = true;
    await drawn();
    const [online, stores, refunds] = boxes(el) as [DOMRect, DOMRect, DOMRect];
    expect(stores.x).toBe(online.x);
    expect(stores.y + stores.height).toBeCloseTo(online.y - 2, 0);
    expect(refunds.y).toBeCloseTo(online.y + online.height, 0);
    const ticks = all<HTMLElement>(el, ".ticks span").map(
      (tick) => tick.textContent,
    );
    expect(ticks[0]).toBe("-1,000");
    expect(ticks.at(-1)).toBe("3,000");
    expect(el.hasAttribute("stacked")).toBe(true);
  });

  it("draws at least a pixel for a number next to nothing, and nothing for zero", async () => {
    const el = await chart({
      rows: [
        { month: "A", sales: 1000000 },
        { month: "B", sales: 1 },
        { month: "C", sales: 0 },
        { month: "D", sales: -1 },
      ],
    });
    const bars = boxes(el);
    expect(bars).toHaveLength(3);
    expect(bars[1]?.height).toBeGreaterThanOrEqual(1);
    expect(bars[2]?.height).toBeGreaterThanOrEqual(1);
  });

  it("fits 500 bars into 320px", async () => {
    const el = await chart({
      rows: Array.from({ length: 500 }, (_, index) => ({
        month: `${index}`,
        sales: index,
      })),
    });
    (el.parentElement as HTMLElement).style.width = "320px";
    await expect
      .poll(() => all<SVGSVGElement>(el, "svg")[0]?.viewBox.baseVal.width)
      .toBe(plot(el).clientWidth);
    const last = boxes(el).at(-1) as DOMRect;
    expect(last.x + last.width).toBeLessThanOrEqual(plot(el).clientWidth + 1);
  });

  it("brings out the bars of the point under the pointer", async () => {
    const el = await chart({ series: SERIES });
    const { width } = plot(el).getBoundingClientRect();
    await userEvent.hover(plot(el), { position: { x: width - 4, y: 5 } });
    expect(all(el, ".on").map((bar) => bar.dataset.point)).toEqual(["2", "2"]);
    expect(plot(el).getAttribute("aria-valuetext")).toBe(
      "Mar 2026: Online 1,500, Stores 900",
    );
    await userEvent.unhover(plot(el));
    expect(all(el, ".on")).toHaveLength(0);
  });

  it("starts at the first bar with the keys", async () => {
    const el = await chart();
    expect(plot(el).getAttribute("aria-valuenow")).toBe("1");
    plot(el).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(plot(el).getAttribute("aria-valuetext")).toBe("Feb 2026: 1,800");
  });
});
