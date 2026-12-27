import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import {
  emulatesForcedColors,
  inForcedColors,
  mount,
  probe,
  tabFromField,
} from "../../../testing/probe.ts";
import type { SwellLineChart } from "./line-chart.ts";
import "./line-chart.ts";

const MONTHS = [
  { month: "2026-01", sales: 1200, before: 900, shop: { online: 700 } },
  { month: "2026-02", sales: 1800, before: 1100, shop: { online: 900 } },
  { month: "2026-03", sales: 1500, before: 1400, shop: { online: 800 } },
];
const DOLLARS = {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
} as const;

/** The task's microtasks are over, so the chart is drawn. */
const drawn = () => new Promise((resolve) => setTimeout(resolve));

async function chart(
  properties: Partial<SwellLineChart> = {},
  attributes = 'category="month" value="sales"',
): Promise<SwellLineChart> {
  const el = mount<HTMLElement>(
    `<div lang="en-US" style="width: 600px"><swell-line-chart aria-label="Sales by month" ${attributes}></swell-line-chart></div>`,
  ).firstElementChild as SwellLineChart;
  Object.assign(el, { rows: MONTHS, ...properties });
  await drawn();
  return el;
}

const all = <T extends Element = HTMLElement>(el: Element, selector: string) =>
  [...(el.shadowRoot?.querySelectorAll<T>(selector) ?? [])] as T[];
const one = <T extends Element = HTMLElement>(el: Element, selector: string) =>
  all<T>(el, selector)[0] as T;
const texts = (el: Element, selector: string) =>
  all(el, selector).map((each) => each.textContent);
const plot = (el: Element) => one(el, ".plot");
const said = (el: Element) => plot(el).getAttribute("aria-valuetext");
const tip = (el: Element) => one(el, ".tip");
/** How much wider the drawing is than its place; it follows a new width a moment later. */
const overWide = (el: Element) =>
  one<SVGSVGElement>(el, "svg").viewBox.baseVal.width - plot(el).clientWidth;
/** The table as rows of cells. */
const table = (el: Element) =>
  all<HTMLTableRowElement>(el, "tr").map((row) =>
    [...row.cells].map((cell) => cell.textContent),
  );

// The mouse still rests where the last test left it, maybe over a chart that this one draws.
beforeEach(() =>
  userEvent.hover(document.documentElement, { position: { x: 1, y: 800 } }),
);
afterEach(() => {
  document.body.replaceChildren();
  configure({});
});

describe("swell-line-chart", () => {
  describe("records", () => {
    it("draws a line, an area and a dot at the last point", async () => {
      const el = await chart();
      expect(all(el, ".line")).toHaveLength(1);
      expect(all(el, ".area")).toHaveLength(1);
      expect(all(el, ".dot")).toHaveLength(3);
      expect(getComputedStyle(one(el, ".dot.last")).visibility).toBe("visible");
      expect(getComputedStyle(one(el, ".dot")).visibility).toBe("hidden");
      expect(getComputedStyle(one(el, ".line")).stroke).toBe(
        probe("var(--swell-color-accent)", "color"),
      );
    });

    it("takes properties set before it is defined and draws again with new records", async () => {
      const el = await chart();
      el.rows = MONTHS.slice(0, 2);
      await drawn();
      expect(all(el, ".dot")).toHaveLength(2);
      el.removeAttribute("value");
      await drawn();
      expect(one(el, ".empty").hidden).toBe(false);
    });

    it("reads a field inside another, a function of the record, and a number written as text", async () => {
      const el = await chart({}, 'category="month" value="shop.online"');
      expect(said(el)).toBe("Mar 2026: 800");
      el.value = (row: { sales: number }) => String(row.sales / 2);
      await drawn();
      expect(said(el)).toBe("Mar 2026: 750");
      expect(el.hasAttribute("value")).toBe(false);
      el.value = "before";
      await drawn();
      expect(said(el)).toBe("Mar 2026: 1,400");
      expect(el.getAttribute("value")).toBe("before");
    });

    it("leaves a gap where a value is missing, and a dot for a value alone", async () => {
      const el = await chart({
        rows: [
          { month: "A", sales: 1 },
          { month: "B", sales: null },
          { month: "C", sales: 3 },
          { month: "D", sales: "" },
          { month: "E", sales: 2 },
          { month: "F", sales: 4 },
        ],
      });
      const line = one(el, ".line").getAttribute("d") ?? "";
      expect(line.match(/M/g)).toHaveLength(3);
      expect(all(el, ".dot.alone")).toHaveLength(2);
      expect(table(el)[2]).toEqual(["B", "–"]);
    });

    it.each([
      ["none", undefined],
      ["null", null],
      ["an empty list", []],
      ["no value in any", [{ month: "A" }, { month: "B" }]],
    ])("says that there is nothing with %s", async (_, rows) => {
      const el = await chart({ rows });
      expect(one(el, ".empty").textContent).toBe("Nothing here yet.");
      expect(plot(el).tabIndex).toBe(-1);
      expect(all(el, "svg *")).toHaveLength(0);
      expect(one(el, "table").hidden).toBe(true);
      el.setAttribute("empty", "No sales.");
      await drawn();
      expect(one(el, ".empty").textContent).toBe("No sales.");
    });

    it("passes over a record and a series that are missing", async () => {
      const el = await chart({
        rows: [null, undefined, ...MONTHS] as object[],
        category: (row: { month: string }) => row.month,
        series: [{ label: "Sales", value: "sales" }, false] as never,
      });
      expect(all(el, ".dot")).toHaveLength(3);
    });

    it("draws one record, zeros and huge numbers inside its plot", async () => {
      for (const numbers of [[5], [0, 0], [-3, -8], [1e15, 2e15], [1e-6]]) {
        const el = await chart({
          rows: numbers.map((sales, index) => ({ month: `${index}`, sales })),
        });
        const box = plot(el).getBoundingClientRect();
        for (const dot of all(el, ".dot")) {
          const at = dot.getBoundingClientRect();
          expect(at.top + at.height / 2).toBeGreaterThanOrEqual(box.top - 1);
          expect(at.top + at.height / 2).toBeLessThanOrEqual(box.bottom + 1);
        }
      }
    });
  });

  describe("words and numbers", () => {
    it("writes months, days, times and dates in the language of the page", async () => {
      const el = await chart({
        rows: [
          { month: "2026-12", sales: 1 },
          { month: "2026-12-28", sales: 1 },
          { month: new Date(2026, 11, 29), sales: 1 },
          { month: new Date(2026, 11, 30, 12).toISOString(), sales: 1 },
          { month: "2026-99-99", sales: 1 },
          { month: "Week 3", sales: 1 },
          { month: null, sales: 1 },
        ],
      });
      const names = () => table(el).map(([name]) => name);
      expect(names().slice(1)).toEqual([
        "Dec 2026",
        "Dec 28, 2026",
        "Dec 29, 2026",
        "Dec 30, 2026",
        "2026-99-99",
        "Week 3",
        "–",
      ]);
      expect(texts(el, ".names span")[0]).toBe("Dec");
      (el.parentElement as HTMLElement).lang = "de";
      el.rows = MONTHS;
      await drawn();
      expect(names()[1]).toBe("Jan. 2026");
      expect(said(el)).toBe("März 2026: 1.500");
    });

    /** The names in the table and those on the axis, for points with these times. */
    const written = async (...times: (string | Date)[]) => {
      const el = await chart({
        rows: times.map((month) => ({ month, sales: 1 })),
      });
      // WebKit writes "Dec 26, 2026 at 9:00 AM".
      const plain = (each: string | null | undefined) =>
        each?.replace(" at ", ", ").replace(/\s/g, " ");
      return {
        names: table(el)
          .slice(1)
          .map(([name]) => plain(name)),
        axis: texts(el, ".names span").map(plain),
      };
    };

    it("says the year on an axis of a year or more, however few its points are", async () => {
      expect((await written("2024-06", "2025-06", "2026-06")).axis).toEqual([
        "Jun 2024",
        "Jun 2025",
        "Jun 2026",
      ]);
      expect((await written("2026-12-28", "2027-01-04")).axis).toEqual([
        "Dec 28",
        "Jan 4",
      ]);
    });

    it("takes full times all at midnight in UTC for days, wherever the reader is", async () => {
      const { names } = await written(
        "2026-12-01T00:00:00.000Z",
        "2026-12-02T00:00:00Z",
      );
      expect(names).toEqual(["Dec 1, 2026", "Dec 2, 2026"]);
    });

    it("says the hour of several times on one day", async () => {
      const at = (day: number, hour: number) => new Date(2026, 11, day, hour);
      expect(await written(at(26, 9), at(26, 18))).toEqual({
        names: ["Dec 26, 2026, 9:00 AM", "Dec 26, 2026, 6:00 PM"],
        axis: ["9:00 AM", "6:00 PM"],
      });
      expect((await written(at(26, 9), at(26, 18), at(27, 9))).axis[0]).toBe(
        "Dec 26, 9:00 AM",
      );
    });

    it("writes numbers with a function or with the options of Intl, which shorten the axis", async () => {
      const el = await chart({
        format: DOLLARS,
        rows: [{ month: "A", sales: 41260 }],
      });
      expect(said(el)).toBe("A: $41,260");
      expect(texts(el, ".ticks span")).toEqual([
        "$0",
        "$10K",
        "$20K",
        "$30K",
        "$40K",
        "$50K",
      ]);
      el.format = (value) => `${value} kg`;
      await drawn();
      expect(said(el)).toBe("A: 41260 kg");
      expect(texts(el, ".ticks span")[1]).toBe("10000 kg");
      el.format = undefined;
      await drawn();
      expect(said(el)).toBe("A: 41,260");
    });

    it("starts the axis at zero, or under it for negative numbers, in round steps", async () => {
      const ticks = async (...numbers: number[]) => {
        const el = await chart({
          rows: numbers.map((sales) => ({ month: "A", sales })),
        });
        return texts(el, ".ticks span");
      };
      expect(await ticks(812, 790)).toEqual([
        "0",
        "200",
        "400",
        "600",
        "800",
        "1,000",
      ]);
      expect(await ticks(-30, 60)).toEqual([
        "-40",
        "-20",
        "0",
        "20",
        "40",
        "60",
      ]);
      expect(await ticks(1, 2)).toEqual(["0", "1", "2"]);
      expect(await ticks(0)).toEqual(["0", "1"]);
      expect((await ticks(0.3)).at(-1)).toBe("0.3");
      const el = await chart({
        format: { style: "currency", currency: "USD" },
        rows: [{ month: "A", sales: 1.2 }],
      });
      expect(texts(el, ".ticks span")).toEqual([
        "$0",
        "$0.25",
        "$0.50",
        "$0.75",
        "$1",
        "$1.25",
      ]);
    });
  });

  describe("series and the earlier period", () => {
    it("draws the earlier period dashed and names both lines", async () => {
      const el = await chart(
        {},
        'category="month" value="sales" compare="before"',
      );
      expect(all(el, ".line")).toHaveLength(2);
      expect(all(el, ".area")).toHaveLength(1);
      expect(getComputedStyle(one(el, ".line.before")).strokeDasharray).toBe(
        "4px, 4px",
      );
      expect(texts(el, ".legend span")).toEqual(["Now", "Before"]);
      expect(said(el)).toBe("Mar 2026: Now 1,500, Before 1,400");
      el.setAttribute("value-label", "This year");
      el.setAttribute("compare-label", "Last year");
      await drawn();
      expect(texts(el, ".legend span")).toEqual(["This year", "Last year"]);
    });

    it("draws several series, each in its color, and says each in the table", async () => {
      const el = await chart({
        series: [
          { label: "All", value: "sales" },
          { label: "Online", value: "shop.online" },
        ],
      });
      expect(all(el, ".area")).toHaveLength(0);
      expect(all(el, "g").map((group) => group.dataset.series)).toEqual([
        "2",
        "1",
      ]);
      expect(table(el)).toEqual([
        ["", "All", "Online"],
        ["Jan 2026", "1,200", "700"],
        ["Feb 2026", "1,800", "900"],
        ["Mar 2026", "1,500", "800"],
      ]);
    });

    it("draws the seventh series and those after it in gray", async () => {
      const el = await chart({
        series: Array.from({ length: 8 }, (_, index) => ({
          label: `S${index}`,
          value: "sales",
        })),
      });
      expect(all(el, ".legend .key").map((key) => key.dataset.series)).toEqual([
        "1",
        "2",
        "3",
        "4",
        "5",
        "6",
        "muted",
        "muted",
      ]);
    });

    it("takes the colors of the configuration", async () => {
      configure({ chart: { color: { "1": "rgb(1, 2, 3)" } } });
      const el = await chart();
      expect(getComputedStyle(one(el, ".line")).stroke).toBe("rgb(1, 2, 3)");
    });
  });

  describe("pointer and keys", () => {
    it("is a slider over the points, named as the chart, inside a figure", async () => {
      const el = await chart();
      await expect
        .element(page.getByRole("figure", { name: "Sales by month" }))
        .toBeInTheDocument();
      await expect
        .element(page.getByRole("slider", { name: "Sales by month" }))
        .toBeInTheDocument();
      expect(plot(el).getAttribute("aria-valuemax")).toBe("3");
      expect(plot(el).getAttribute("aria-valuenow")).toBe("3");
      expect(said(el)).toBe("Mar 2026: 1,500");
    });

    it("takes its name from an element in the page", async () => {
      mount(
        '<div><h2 id="chart-title">Visits</h2><swell-line-chart aria-labelledby="chart-title" category="month" value="sales"></swell-line-chart></div>',
      );
      const el = document.querySelector("swell-line-chart") as SwellLineChart;
      el.rows = MONTHS;
      await expect
        .element(page.getByRole("slider", { name: "Visits" }))
        .toBeInTheDocument();
    });

    it("goes through the points with the keys and starts at the last one", async () => {
      tabFromField();
      const el = await chart();
      await userEvent.tab();
      expect(tip(el).hidden).toBe(false);
      expect(tip(el).textContent).toBe("Mar 20261,500");
      await userEvent.keyboard("{ArrowLeft}");
      expect(said(el)).toBe("Feb 2026: 1,800");
      expect(getComputedStyle(one(el, ".dot.last")).visibility).toBe("hidden");
      expect(getComputedStyle(one(el, ".dot.on")).visibility).toBe("visible");
      await userEvent.keyboard("{Home}");
      expect(said(el)).toBe("Jan 2026: 1,200");
      await userEvent.keyboard("{ArrowLeft}");
      expect(said(el)).toBe("Jan 2026: 1,200");
      await userEvent.keyboard("{ArrowUp}{PageUp}");
      expect(said(el)).toBe("Mar 2026: 1,500");
      await userEvent.keyboard("{PageDown}");
      expect(said(el)).toBe("Feb 2026: 1,800");
      await userEvent.keyboard("{Escape}");
      expect(tip(el).hidden).toBe(true);
      await userEvent.keyboard("{End}");
      expect(said(el)).toBe("Mar 2026: 1,500");
      await userEvent.tab();
      expect(tip(el).hidden).toBe(true);
    });

    it("turns the arrow keys around from right to left, and mirrors the drawing", async () => {
      tabFromField();
      const el = await chart();
      (el.parentElement as HTMLElement).dir = "rtl";
      await userEvent.tab();
      await userEvent.keyboard("{ArrowRight}");
      expect(said(el)).toBe("Feb 2026: 1,800");
      const box = plot(el).getBoundingClientRect();
      const last = one(el, ".dot.last").getBoundingClientRect();
      expect(last.left + last.width / 2).toBeCloseTo(box.left, 0);
    });

    it("shows the point nearest to the pointer, and hides it as the pointer leaves", async () => {
      const el = await chart();
      const { width } = plot(el).getBoundingClientRect();
      await userEvent.hover(plot(el), {
        position: { x: width * 0.45, y: 40 },
      });
      expect(tip(el).hidden).toBe(false);
      expect(said(el)).toBe("Feb 2026: 1,800");
      expect(getComputedStyle(one(el, ".cursor")).visibility).toBe("visible");
      await userEvent.unhover(plot(el));
      expect(tip(el).hidden).toBe(true);
      expect(getComputedStyle(one(el, ".cursor")).visibility).toBe("hidden");
    });

    it("keeps the tip of a touch until the next press elsewhere", async () => {
      const el = await chart();
      const box = plot(el).getBoundingClientRect();
      const touch = (type: string, x: number) =>
        plot(el).dispatchEvent(
          new PointerEvent(type, {
            pointerType: "touch",
            clientX: x,
            clientY: box.top + 20,
            bubbles: true,
            composed: true,
          }),
        );
      touch("pointermove", box.left + 2);
      touch("pointerleave", box.left + 2);
      expect(tip(el).hidden).toBe(false);
      expect(said(el)).toBe("Jan 2026: 1,200");
      touch("pointerdown", box.left + 2);
      expect(tip(el).hidden).toBe(false);
      document.body.dispatchEvent(
        new PointerEvent("pointerdown", { bubbles: true }),
      );
      expect(tip(el).hidden).toBe(true);
    });

    it("keeps the tip inside the plot, beside the point", async () => {
      tabFromField();
      const el = await chart(
        {},
        'category="month" value="sales" compare="before" value-label="A name that is much too long for the tip of a chart"',
      );
      (el.parentElement as HTMLElement).style.width = "300px";
      await userEvent.tab();
      for (let point = 0; point < 3; point++) {
        const box = plot(el).getBoundingClientRect();
        const at = tip(el).getBoundingClientRect();
        expect(at.left).toBeGreaterThanOrEqual(box.left - 0.5);
        expect(at.right).toBeLessThanOrEqual(box.right + 0.5);
        await userEvent.keyboard("{ArrowLeft}");
      }
    });

    it("keeps the focus and the point while its records change", async () => {
      tabFromField();
      const el = await chart();
      await userEvent.tab();
      await userEvent.keyboard("{Home}");
      el.rows = MONTHS.map((row) => ({ ...row, sales: row.sales + 1 }));
      await drawn();
      expect(said(el)).toBe("Jan 2026: 1,201");
      expect(tip(el).hidden).toBe(false);
      el.rows = [];
      await drawn();
      expect(tip(el).hidden).toBe(true);
      expect(el.shadowRoot?.activeElement).toBe(plot(el));
      el.rows = MONTHS;
      await drawn();
      await userEvent.keyboard("{End}");
      expect(said(el)).toBe("Mar 2026: 1,500");
    });
  });

  describe("size", () => {
    it("is as high as height says, and draws at its own width", async () => {
      const el = await chart();
      expect(el.height).toBe(240);
      expect(el.offsetHeight).toBe(240);
      el.height = 140;
      await drawn();
      expect(el.offsetHeight).toBe(140);
      el.rows = [];
      await drawn();
      expect(el.offsetHeight).toBe(140);
      el.rows = MONTHS;
      (el.parentElement as HTMLElement).style.width = "320px";
      await expect.poll(() => overWide(el)).toBe(0);
      expect(el.scrollWidth).toBeLessThanOrEqual(320);
    });

    it.each(["en-US", "de-DE", "fr-FR"])(
      "never cuts a date with its year in %s",
      async (lang) => {
        const el = await chart({
          rows: Array.from({ length: 400 }, (_, index) => ({
            month: new Date(Date.UTC(2026, 8, 1 + index))
              .toISOString()
              .slice(0, 10),
            sales: index,
          })),
        });
        const place = el.parentElement as HTMLElement;
        place.lang = lang;
        place.style.width = "300px";
        el.rows = [...(el.rows ?? [])];
        await expect.poll(() => overWide(el)).toBe(0);
        const names = all(el, ".names span");
        expect(names.length).toBeGreaterThan(1);
        for (const name of names) {
          expect(name.textContent).toMatch(/202[67]/);
          expect(name.scrollWidth).toBeLessThanOrEqual(name.offsetWidth);
        }
      },
    );

    it.each([
      [260, 60],
      [320, 60],
      [600, 60],
      [1200, 60],
      [320, 2],
      [320, 3],
      [400, 3],
      [320, 13],
    ])(
      "never lets the names under it touch at %ipx with %i points",
      async (width, length) => {
        const el = await chart({
          rows: Array.from({ length }, (_, index) => ({
            month:
              index % 7 && length > 3
                ? `Name ${index}`
                : "A name that nobody would read to its end",
            sales: index,
          })),
        });
        (el.parentElement as HTMLElement).style.width = `${width}px`;
        await expect.poll(() => overWide(el)).toBe(0);
        const box = plot(el).getBoundingClientRect();
        const names = all(el, ".names span").map((name) =>
          name.getBoundingClientRect(),
        );
        expect(names.length).toBeGreaterThan(1);
        names.forEach((name, index) => {
          const next = names[index + 1];
          if (next) expect(name.right).toBeLessThan(next.left);
          expect(name.left).toBeGreaterThanOrEqual(
            el.getBoundingClientRect().left - 0.5,
          );
          expect(name.right).toBeLessThanOrEqual(box.right + 0.5);
        });
      },
    );
  });

  it.skipIf(!emulatesForcedColors)(
    "draws its line in the color of the text with forced colors",
    async () => {
      const el = await chart();
      await inForcedColors(() => {
        expect(getComputedStyle(one(el, ".line")).stroke).toBe(
          probe("CanvasText", "color"),
        );
      });
    },
  );
});
