import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { mount, tabFromField } from "../../../testing/probe.ts";
import type { SwellDonutChart } from "./donut-chart.ts";
import "./donut-chart.ts";

const CHANNELS = [
  { channel: "Online", orders: 60 },
  { channel: "Stores", orders: 30 },
  { channel: "Wholesale", orders: 10 },
];
/** Parts named after their numbers, in this order. */
const parts = (...numbers: (number | null)[]) =>
  numbers.map((orders) => ({ channel: `P${orders}`, orders }));

const drawn = () => new Promise((resolve) => setTimeout(resolve));

async function donut(
  properties: Partial<SwellDonutChart> = {},
  attributes = "",
): Promise<SwellDonutChart> {
  const el = mount<HTMLElement>(
    `<div lang="en-US" style="width: 600px"><swell-donut-chart aria-label="Orders by channel" category="channel" value="orders" ${attributes}></swell-donut-chart></div>`,
  ).firstElementChild as SwellDonutChart;
  Object.assign(el, { rows: CHANNELS, ...properties });
  await drawn();
  return el;
}

const all = <T extends Element = HTMLElement>(el: Element, selector: string) =>
  [...(el.shadowRoot?.querySelectorAll<T>(selector) ?? [])] as T[];
const plot = (el: Element) => all(el, ".plot")[0] as HTMLElement;
const middle = (el: Element) =>
  all(el, ".middle > *").map((each) => each.textContent);
const legend = (el: Element) =>
  all<HTMLTableRowElement>(el, "tr").map((row) =>
    [...row.cells].map((cell) => cell.textContent),
  );

// The mouse still rests where the last test left it, maybe over a chart that this one draws.
beforeEach(() =>
  userEvent.hover(document.documentElement, { position: { x: 1, y: 800 } }),
);
afterEach(() => document.body.replaceChildren());

describe("swell-donut-chart", () => {
  it("shows the total in the middle and each part with its value and share", async () => {
    const el = await donut();
    expect(middle(el)).toEqual(["100", "Total"]);
    await expect.element(page.getByText("100", { exact: true })).toBeVisible();
    expect(legend(el)).toEqual([
      ["Online", "60", "60%"],
      ["Stores", "30", "30%"],
      ["Wholesale", "10", "10%"],
    ]);
    expect(all(el, ".part")).toHaveLength(3);
    el.setAttribute("total-label", "orders");
    await drawn();
    expect(middle(el)).toEqual(["100", "orders"]);
  });

  it("keeps the five largest of more than six parts, and the rest together", async () => {
    const el = await donut({ rows: parts(1, 9, 2, 8, 7, 3, 6, 5) });
    expect(legend(el).map(([name, value]) => [name, value])).toEqual([
      ["P9", "9"],
      ["P8", "8"],
      ["P7", "7"],
      ["P6", "6"],
      ["P5", "5"],
      ["Other", "6"],
    ]);
    expect(all(el, ".part").at(-1)?.dataset.series).toBe("muted");
    el.setAttribute("other-label", "The rest");
    await drawn();
    expect(legend(el).at(-1)?.[0]).toBe("The rest");
    el.rows = parts(1, 2, 3, 4, 5, 6);
    await drawn();
    expect(legend(el)).toHaveLength(6);
  });

  it("leaves out missing and negative numbers, and says a share too small for a digit", async () => {
    const el = await donut({ rows: parts(100000, null, -5, 0, 1) });
    expect(legend(el)).toEqual([
      ["P100000", "100,000", "100%"],
      ["P0", "0", "0%"],
      ["P1", "1", "<0.1%"],
    ]);
  });

  it("draws an empty ring when every part is zero, and a word without parts", async () => {
    const el = await donut({ rows: parts(0, 0) });
    expect(all(el, ".none")).toHaveLength(1);
    expect(middle(el)).toEqual(["0", "Total"]);
    el.rows = [];
    await drawn();
    expect(all(el, "svg *")).toHaveLength(0);
    expect(middle(el)).toEqual(["", ""]);
    expect(all(el, ".empty")[0]?.textContent).toBe("Nothing here yet.");
    expect(el.offsetHeight).toBe(148);
  });

  it("goes through the parts with the keys and says them in the middle", async () => {
    tabFromField();
    const el = await donut();
    await expect
      .element(page.getByRole("slider", { name: "Orders by channel" }))
      .toBeInTheDocument();
    await userEvent.tab();
    expect(middle(el)).toEqual(["60", "Online"]);
    await userEvent.keyboard("{ArrowRight}");
    expect(middle(el)).toEqual(["30", "Stores"]);
    expect(plot(el).getAttribute("aria-valuetext")).toBe("Stores: 30, 30%");
    await userEvent.keyboard("{Escape}");
    expect(middle(el)).toEqual(["100", "Total"]);
  });

  it("brings out the part under the pointer, in the ring and in the legend", async () => {
    const el = await donut();
    // The ring starts at the top and goes around with the clock.
    await userEvent.hover(plot(el), { position: { x: 141, y: 74 } });
    expect(middle(el)).toEqual(["60", "Online"]);
    await userEvent.hover(plot(el), { position: { x: 7, y: 80 } });
    expect(middle(el)).toEqual(["30", "Stores"]);
    await userEvent.hover(plot(el), { position: { x: 74, y: 74 } });
    expect(middle(el)).toEqual(["100", "Total"]);
    await userEvent.hover(all(el, "tr")[2] as HTMLElement);
    expect(middle(el)).toEqual(["10", "Wholesale"]);
    expect(all(el, ".part.on").map((part) => part.dataset.point)).toEqual([
      "2",
    ]);
  });

  it("keeps the part the keys have reached when it is drawn anew under a still mouse", async () => {
    tabFromField();
    const el = await donut();
    await userEvent.hover(all(el, "tr")[1] as HTMLElement);
    expect(middle(el)).toEqual(["30", "Stores"]);
    await userEvent.tab();
    expect(middle(el)).toEqual(["60", "Online"]);
    el.rows = [...CHANNELS];
    // The browser says that the pointer is over the new row, without a move.
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(middle(el)).toEqual(["60", "Online"]);
  });

  it("is as high as height says, with a legend under the ring in a narrow place", async () => {
    const el = await donut({}, 'height="110"');
    const table = all(el, "table")[0] as HTMLElement;
    expect(plot(el).offsetWidth).toBe(110);
    expect(plot(el).offsetHeight).toBe(110);
    expect(table.getBoundingClientRect().left).toBeGreaterThan(
      plot(el).getBoundingClientRect().right,
    );
    (el.parentElement as HTMLElement).style.width = "280px";
    expect(table.getBoundingClientRect().top).toBeGreaterThan(
      plot(el).getBoundingClientRect().bottom,
    );
    expect(table.offsetWidth).toBe(280);
  });

  it("keeps a width of its own in a row, which gives it none", async () => {
    const el = await donut();
    const card = el.parentElement as HTMLElement;
    card.style.width = "auto";
    (card.parentElement as HTMLElement).style.display = "flex";
    expect(el.offsetWidth).toBe(280);
  });

  it("keeps long names and numbers inside", async () => {
    const el = await donut({
      rows: [
        { channel: "A name ".repeat(15), orders: 184250000.5 },
        { channel: "Donaudampfschifffahrt".repeat(4), orders: 96000000 },
      ],
      format: { style: "currency", currency: "USD" },
    });
    (el.parentElement as HTMLElement).style.width = "272px";
    expect(el.scrollWidth).toBeLessThanOrEqual(272);
    const value = all(el, "td")[0] as HTMLElement;
    expect(value.scrollWidth).toBeLessThanOrEqual(value.clientWidth);
    const total = all(el, ".middle b")[0] as HTMLElement;
    expect(total.scrollWidth).toBeLessThanOrEqual(110);
  });
});
