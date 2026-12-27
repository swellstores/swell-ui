import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import {
  emulatesForcedColors,
  inForcedColors,
  mount,
  probe,
  tabFromField,
} from "../../../testing/probe.ts";
import type { SwellCalendar } from "./calendar.ts";
import "./calendar.ts";

const LA = "America/Los_Angeles";

/** Mounts a calendar of December 2026, 1000px wide with weeks from Sunday, unless the attributes say another. */
function calendar(
  items: unknown,
  attributes = 'month="2026-12"',
  { width = 1000, content = "", around = "" } = {},
): SwellCalendar {
  const host = mount(`<div style="width: ${width}px" ${around}></div>`);
  const template = document.createElement("template");
  template.innerHTML = `<swell-calendar aria-label="Bookings" first-day="0" ${attributes}>${content}</swell-calendar>`;
  const el = document.importNode(template.content, true)
    .firstElementChild as SwellCalendar;
  el.items = items as object[];
  host.append(el);
  return el;
}

const all = (el: Element, selector: string) => [
  ...(el.shadowRoot?.querySelectorAll<HTMLElement>(selector) ?? []),
];
const one = (el: Element, selector: string) =>
  all(el, selector)[0] as HTMLElement;
const cell = (el: Element, day: string) => one(el, `[data-day="${day}"]`);
const days = (el: Element) =>
  all(el, ".day").map((day) => day.dataset.day as string);
/** What a day draws: the time and the label of each item that starts there, and how many more it has. */
const drawn = (el: Element, day: string) =>
  [...cell(el, day).querySelectorAll(".item .time, .item .label, .more")].map(
    (part) => part.textContent,
  );
const bars = (el: Element, label: string) =>
  all(el, ".item").filter(
    (item) => item.querySelector(".label")?.textContent === label,
  );
const title = (el: Element) => one(el, ".title").textContent;
const headings = (el: Element) =>
  all(el, ".list .heading").map((heading) => heading.textContent);
const panel = (el: Element) => one(el, ".panel");
const isOpen = (el: Element) => panel(el).matches(":popover-open");
const active = (el: Element) => el.shadowRoot?.activeElement as HTMLElement;
const box = (element: Element) => element.getBoundingClientRect();
const near = (a: number, b: number) => Math.abs(a - b) < 1;

/** The calendar draws once for all that a script sets together, right after it. */
const settled = () => Promise.resolve();

/** The calendar's own events from now on, as text. */
function events(el: Element): string[] {
  const log: string[] = [];
  el.addEventListener("month", (event) =>
    log.push(`month ${(event as CustomEvent<{ month: string }>).detail.month}`),
  );
  document.body.addEventListener("add", (event) =>
    log.push(`add ${(event as CustomEvent<{ day: string }>).detail.day}`),
  );
  document.body.addEventListener("open", (event) =>
    log.push(
      `open ${JSON.stringify((event as CustomEvent<{ item: object }>).detail.item)}`,
    ),
  );
  return log;
}

const FULL = Array.from({ length: 6 }, (_, index) => ({
  id: `f${index}`,
  label: `Full ${index}`,
  from: "2026-12-09",
}));

afterEach(() => {
  configure({});
  document.body.replaceWith(document.createElement("body"));
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** Holds the clock at a time. */
const at = (now: string) => vi.useFakeTimers({ now: new Date(now) });

describe("swell-calendar", () => {
  describe("the month", () => {
    it("shows the month of its attribute in full weeks, and tells its first and last day", async () => {
      const el = calendar([]);
      expect(title(el)).toBe("December 2026");
      expect(el.month).toBe("2026-12");
      expect([el.first, el.last]).toEqual(["2026-11-29", "2027-01-02"]);
      expect(days(el)).toHaveLength(35);
      expect(cell(el, "2027-01-01").querySelector(".number")?.textContent).toBe(
        "Jan 1",
      );
      expect(all(el, "[data-outside]").map((day) => day.dataset.day)).toEqual([
        "2026-11-29",
        "2026-11-30",
        "2027-01-01",
        "2027-01-02",
      ]);
      el.month = "2026-02";
      await settled();
      expect([el.first, el.last]).toEqual(["2026-02-01", "2026-02-28"]);
      expect(days(el)).toHaveLength(28);
      el.month = "2026-08";
      await settled();
      expect(days(el)).toHaveLength(42);
    });

    it("shows today's month without one, or with one it can't read, in the calendar's zone", async () => {
      at("2027-01-01T02:00:00Z");
      const el = calendar([], `time-zone="${LA}"`);
      expect(el.month).toBe("2026-12");
      expect(cell(el, "2026-12-31").getAttribute("aria-current")).toBe("date");
      el.setAttribute("time-zone", "Asia/Tokyo");
      await settled();
      expect(el.month).toBe("2027-01");
      expect(all(el, "[aria-current]").map((day) => day.dataset.day)).toEqual([
        "2027-01-01",
      ]);
      for (const month of ["soon", "2026-13", "2026-1", "0000-01"]) {
        el.month = month;
        await settled();
        expect(title(el)).toBe("January 2027");
      }
    });

    it("marks the new day when the page is left open overnight", () => {
      at("2026-12-31T23:59:30Z");
      const el = calendar([], 'month="2026-12" time-zone="UTC"');
      const today = () => all(el, "[aria-current]").map((d) => d.dataset.day);
      expect(today()).toEqual(["2026-12-31"]);
      vi.advanceTimersByTime(60_000);
      expect(today()).toEqual(["2027-01-01"]);
    });

    it("starts its weeks on first-day, or on the reader's", async () => {
      const names = (el: Element) =>
        all(el, ".name").map((name) => name.getAttribute("aria-label"));
      const el = calendar([]);
      expect(names(el)[0]).toBe("Sunday");
      el.setAttribute("first-day", "1");
      await settled();
      expect(names(el)[0]).toBe("Monday");
      expect(el.first).toBe("2026-11-30");
      el.setAttribute("first-day", "7");
      await settled();
      expect(names(el)[0]).toBe("Sunday");
      for (const language of ["de-DE", "ar-EG", "en-US"]) {
        vi.spyOn(navigator, "language", "get").mockReturnValue(language);
        el.removeAttribute("first-day");
        await settled();
        el.setAttribute("first-day", "");
        await settled();
        expect(names(el)[0]).toBe(
          { "de-DE": "Monday", "ar-EG": "Saturday", "en-US": "Sunday" }[
            language
          ],
        );
      }
    });

    it("goes to the months around it and to today's, and fires month only for the user", async () => {
      at("2026-12-26T12:00:00Z");
      const el = calendar([], 'month="2026-12" time-zone="UTC"');
      const log = events(el);
      el.month = "2027-01";
      expect(log).toEqual([]);
      vi.useRealTimers();
      await userEvent.click(page.getByRole("button", { name: "Next month" }));
      await userEvent.click(
        page.getByRole("button", { name: "Previous month" }),
      );
      expect(el.getAttribute("month")).toBe("2027-01");
      vi.useFakeTimers({
        now: new Date("2026-12-26T12:00:00Z"),
        toFake: ["Date"],
      });
      await userEvent.click(page.getByRole("button", { name: "Today" }));
      await userEvent.click(page.getByRole("button", { name: "Today" }));
      expect(log).toEqual(["month 2027-02", "month 2027-01", "month 2026-12"]);
    });

    it("is a grid named by its label and its month, with a full date per day", async () => {
      const el = calendar([
        { label: "Class", from: "2026-12-02T18:00", to: "2026-12-02T20:00" },
        { label: "Rental", from: "2026-12-02", to: "2026-12-04" },
      ]);
      await expect
        .element(page.getByRole("grid", { name: "Bookings, December 2026" }))
        .toBeInTheDocument();
      expect(all(el, '[role="row"]')).toHaveLength(6);
      expect(all(el, '[role="columnheader"]')).toHaveLength(7);
      for (const name of [
        /^Tuesday, December 1$/,
        /^Wednesday, December 2 Dec 2 . 4 Rental 6:00 . 8:00.PM Class$/,
        /^Thursday, December 3 Dec 2 . 4 Rental$/,
      ])
        await expect
          .element(page.getByRole("gridcell", { name }))
          .toBeInTheDocument();
      expect(one(el, ".title span").getAttribute("aria-live")).toBe("polite");
    });
  });

  describe("items", () => {
    it("reads fields by name, with dots, and by function", async () => {
      const items = [
        { start_date: "2026-12-03", customer: { name: "Ada" }, kind: "danger" },
      ];
      const el = calendar(
        items,
        'month="2026-12" from="start_date" item-label="customer.name" item-type="kind"',
      );
      expect(drawn(el, "2026-12-03")).toEqual(["Ada"]);
      expect(bars(el, "Ada")[0]?.dataset.type).toBe("danger");
      el.itemLabel = (item) => `For ${(item as { kind: string }).kind}`;
      await settled();
      el.itemType = () => "success";
      await settled();
      el.from = () => new Date(2026, 11, 4, 9);
      await settled();
      expect(drawn(el, "2026-12-04")).toEqual(["9 AM", "For danger"]);
      expect(bars(el, "For danger")[0]?.dataset.type).toBe("success");
      expect(typeof el.from).toBe("function");
      el.itemLabel = "kind";
      await settled();
      expect(drawn(el, "2026-12-04")).toEqual(["9 AM", "danger"]);
      expect(el.getAttribute("item-label")).toBe("kind");
    });

    it("keeps properties set before the element is defined or in the page", () => {
      const el = document.createElement("swell-calendar");
      el.items = [{ label: "A", from: "2026-12-03" }];
      el.month = "2026-12";
      expect(all(el, ".day")).toHaveLength(0);
      mount('<div style="width: 1000px"></div>').append(el);
      expect(drawn(el, "2026-12-03")).toEqual(["A"]);
    });

    it("shows full times on the days and clock of its zone, also on the days the clock changes", async () => {
      const spring = [
        { label: "Before", from: "2026-03-08T09:59:00Z" },
        { label: "After", from: "2026-03-08T10:00:00Z" },
        { label: "Late", from: "2026-03-09T06:30:00Z" },
        { label: "Next", from: "2026-03-09T07:00:00Z" },
      ];
      const el = calendar(spring, `month="2026-03" time-zone="${LA}"`);
      expect(drawn(el, "2026-03-08").map(plain)).toEqual([
        "1:59 AM",
        "Before",
        "3 AM",
        "After",
        "11:30 PM",
        "Late",
      ]);
      expect(drawn(el, "2026-03-09").map(plain)).toEqual(["12 AM", "Next"]);
      el.month = "2026-11";
      await settled();
      el.setAttribute("first-day", "1");
      await settled();
      el.items = [
        {
          label: "Night",
          from: "2026-11-01T06:30:00Z",
          to: "2026-11-02T07:30:00Z",
        },
        { label: "Whole", from: "2026-10-30", to: "2026-11-01" },
      ];
      await settled();
      expect(bars(el, "Whole")).toHaveLength(1);
      expect(spanOf(bars(el, "Whole")[0])).toBe(3);
      // From the evening of October 31 to that of November 1, 25 hours long.
      expect(drawn(el, "2026-10-31").map(plain)).toEqual(["11:30 PM", "Night"]);
      expect(spanOf(bars(el, "Night")[0])).toBe(2);
    });

    it("moves with its zone, across a year's end too", async () => {
      const el = calendar(
        [{ label: "Party", from: "2026-12-31T23:30:00Z" }],
        'month="2026-12" time-zone="UTC"',
      );
      expect(drawn(el, "2026-12-31")).toHaveLength(2);
      el.setAttribute("time-zone", "Pacific/Kiritimati");
      await settled();
      expect(drawn(el, "2026-12-31")).toEqual([]);
      expect(drawn(el, "2027-01-01").map(plain)).toEqual(["1:30 PM", "Party"]);
      el.setAttribute("time-zone", "Pacific/Pago_Pago");
      await settled();
      expect(drawn(el, "2026-12-31").map(plain)).toEqual(["12:30 PM", "Party"]);
    });

    it("leaves out what has no day, and shows what has no label", () => {
      const el = calendar([
        null,
        undefined,
        "text",
        {},
        { from: null, label: "No day" },
        { from: "soon", label: "Not a day" },
        { from: "2026-12-05" },
        { from: "2026-12-06", label: { no: "text" } },
        { from: "2026-12-07", to: "2026-12-01", label: "Ends first" },
      ]);
      expect(all(el, ".item .label").map((e) => e.textContent)).toEqual([
        "–",
        "–",
        "Ends first",
      ]);
      expect(spanOf(bars(el, "Ends first")[0])).toBe(1);
    });

    it("shows none for null, and for what isn't a list", async () => {
      const el = calendar([{ from: "2026-12-05", label: "A" }]);
      for (const items of [null, undefined, {}, "text"]) {
        el.items = items as never;
        await settled();
        expect(all(el, ".item")).toHaveLength(0);
        expect(el.items).toEqual([]);
      }
    });

    it("shows the id of an item without a label", () => {
      const el = calendar([{ id: "B-12", from: "2026-12-05" }]);
      expect(drawn(el, "2026-12-05")).toEqual(["B-12"]);
    });

    it("leaves out a number out of a date's range", () => {
      const el = calendar([
        { from: 1.7e18, label: "Nanoseconds" },
        { from: "2026-12-05", to: 1.7e18, label: "A" },
      ]);
      expect(all(el, ".item .label").map((e) => e.textContent)).toEqual(["A"]);
    });

    it("reads its items once for all that a page sets together", async () => {
      const el = calendar([{ from: "2026-12-05", label: "A" }]);
      const from = vi.fn((item: { from: string }) => item.from);
      Object.assign(el, {
        items: [{ from: "2026-12-06", title: "B" }],
        from,
        to: () => null,
        itemLabel: (item: { title: string }) => item.title,
      });
      await settled();
      expect(drawn(el, "2026-12-06")).toEqual(["B"]);
      expect(from).toHaveBeenCalledTimes(1);
    });

    it("draws thousands of items without a wait", () => {
      const many = Array.from({ length: 3000 }, (_, index) => ({
        id: index,
        label: `Item ${index}`,
        from: new Date(Date.UTC(2026, 11, 1) + index * 900_000).toISOString(),
        to: new Date(Date.UTC(2026, 11, 2) + index * 900_000).toISOString(),
      }));
      const start = performance.now();
      const el = calendar(many);
      expect(performance.now() - start).toBeLessThan(1500);
      expect(all(el, ".more").length).toBeGreaterThan(20);
    });
  });

  describe("bars", () => {
    it("runs an item across its days, on into the next week", () => {
      const el = calendar([
        { label: "Tour", from: "2026-12-10", to: "2026-12-15" },
      ]);
      const [first, second, ...others] = bars(el, "Tour") as [
        HTMLElement,
        HTMLElement,
      ];
      expect(others).toEqual([]);
      const from = box(cell(el, "2026-12-10"));
      const to = box(cell(el, "2026-12-12"));
      expect(box(first).left).toBeGreaterThan(from.left);
      expect(box(first).left).toBeLessThan(from.left + 8);
      expect(near(box(first).right, to.right)).toBe(true);
      expect(near(box(second).left, box(cell(el, "2026-12-13")).left)).toBe(
        false,
      );
      expect(box(second).left).toBeLessThan(
        box(cell(el, "2026-12-13")).left + 2,
      );
      const last = box(cell(el, "2026-12-15"));
      expect(box(second).right).toBeLessThan(last.right);
      expect(box(second).right).toBeGreaterThan(last.right - 8);
      expect(first.hasAttribute("data-after")).toBe(true);
      expect(second.hasAttribute("data-before")).toBe(true);
      expect(second.hasAttribute("data-after")).toBe(false);
    });

    it("keeps what overlaps on lanes of its own, in line across the week", () => {
      const el = calendar([
        { label: "Short", from: "2026-12-08", to: "2026-12-09" },
        { label: "Long", from: "2026-12-07", to: "2026-12-16" },
        { label: "Timed", from: "2026-12-08T09:00" },
        { label: "Later", from: "2026-12-10" },
      ]);
      const top = (label: string, index = 0) =>
        box(bars(el, label)[index] as Element).top;
      expect(top("Long")).toBeLessThan(top("Short"));
      expect(top("Short")).toBeLessThan(top("Timed"));
      expect(near(top("Later"), top("Short"))).toBe(true);
      const boxes = all(el, ".item").map(box);
      for (const [index, a] of boxes.entries())
        for (const b of boxes.slice(index + 1))
          expect(
            a.right <= b.left ||
              b.right <= a.left ||
              a.bottom <= b.top ||
              b.bottom <= a.top,
          ).toBe(true);
    });

    it("mirrors in a right-to-left page", () => {
      const el = calendar(
        [{ label: "Tour", from: "2026-12-10", to: "2026-12-15" }],
        'month="2026-12"',
        { around: 'dir="rtl"' },
      );
      const [first, second] = bars(el, "Tour") as [HTMLElement, HTMLElement];
      expect(box(cell(el, "2026-12-07")).left).toBeLessThan(
        box(cell(el, "2026-12-06")).left,
      );
      expect(near(box(first).left, box(cell(el, "2026-12-12")).left)).toBe(
        true,
      );
      expect(box(second).left).toBeGreaterThan(
        box(cell(el, "2026-12-15")).left,
      );
    });

    it("ends the day before a midnight", () => {
      const el = calendar([
        { label: "Night", from: "2026-12-08T18:00", to: "2026-12-09T00:00" },
      ]);
      expect(spanOf(bars(el, "Night")[0])).toBe(1);
      expect(bars(el, "Night")[0]?.hasAttribute("data-whole")).toBe(false);
    });

    it("fills in the color of its type", () => {
      const el = calendar(
        ["success", "warning", "danger", "neutral", "", "other"].map(
          (type, index) => ({
            type,
            label: type || "none",
            from: `2026-12-${String(index + 7).padStart(2, "0")}`,
          }),
        ),
        'month="2026-12" item-type="type"',
      );
      const fill = (label: string) =>
        getComputedStyle(bars(el, label)[0] as Element).backgroundImage;
      const fills = ["success", "warning", "danger", "neutral", "none"].map(
        fill,
      );
      expect(new Set(fills).size).toBe(5);
      expect(fill("other")).toBe(fill("none"));
      expect(fill("success")).toContain("rgba(18, 148, 94, 0.14)");
    });
  });

  describe("a day with more than it has room for", () => {
    it("shows four items, and three of more with the number of the rest", async () => {
      const el = calendar(FULL.slice(0, 4));
      expect(drawn(el, "2026-12-09")).toHaveLength(4);
      el.items = FULL;
      await settled();
      expect(drawn(el, "2026-12-09")).toEqual([
        "Full 0",
        "Full 1",
        "Full 2",
        "3 more",
      ]);
    });

    it("lists them all in a dialog, closed by Escape with the focus back", async () => {
      const el = calendar(FULL, 'month="2026-12" openable');
      const more = one(el, ".more");
      expect(more.getAttribute("aria-haspopup")).toBe("dialog");
      await userEvent.click(more);
      expect(isOpen(el)).toBe(true);
      await expect
        .element(page.getByRole("dialog", { name: "Wednesday, December 9" }))
        .toBeInTheDocument();
      expect(more.getAttribute("aria-expanded")).toBe("true");
      expect(panel(el).querySelectorAll("button.row")).toHaveLength(6);
      expect(active(el).dataset.key).toBe("item:f0");
      await userEvent.keyboard("{Escape}");
      expect(isOpen(el)).toBe(false);
      expect(active(el)).toBe(more);
      expect(more.getAttribute("aria-expanded")).toBe("false");
    });

    it("closes on a second press, on one outside and when the focus leaves", async () => {
      const el = calendar(FULL, 'month="2026-12" openable');
      const more = one(el, ".more");
      await userEvent.click(more);
      await userEvent.click(more);
      expect(isOpen(el)).toBe(false);
      await userEvent.click(more);
      expect(isOpen(el)).toBe(true);
      await userEvent.click(one(el, ".title"));
      expect(isOpen(el)).toBe(false);
      await userEvent.click(more);
      const field = tabFromField();
      expect(isOpen(el)).toBe(false);
      expect(document.activeElement).toBe(field);
    });

    it("closes with a press on a day, which adds nothing then", async () => {
      const el = calendar(FULL, 'month="2026-12" addable');
      const log = events(el);
      await userEvent.click(one(el, ".more"));
      await userEvent.click(cell(el, "2026-12-29"));
      expect(isOpen(el)).toBe(false);
      await userEvent.click(cell(el, "2026-12-30"));
      expect(log).toEqual(["add 2026-12-30"]);
    });

    it("closes before it opens an item, with the focus back where it was", async () => {
      const el = calendar(FULL, 'month="2026-12" openable');
      const log = events(el);
      const more = one(el, ".more");
      await userEvent.click(more);
      let focused: Element | undefined;
      el.addEventListener("open", () => {
        expect(isOpen(el)).toBe(false);
        focused = active(el);
      });
      await userEvent.click(all(el, ".panel .row")[4] as HTMLElement);
      expect(log).toEqual([`open ${JSON.stringify(FULL[4])}`]);
      expect(focused).toBe(more);
    });

    it("follows the items while it is open, and keeps the focus", async () => {
      const el = calendar(FULL, 'month="2026-12" openable');
      await userEvent.click(one(el, ".more"));
      (all(el, ".panel .row")[2] as HTMLElement).focus();
      el.items = [{ id: "new", label: "New", from: "2026-12-09" }, ...FULL];
      await settled();
      expect(isOpen(el)).toBe(true);
      expect(all(el, ".panel .row")).toHaveLength(7);
      expect(active(el).dataset.key).toBe("item:f2");
      expect(panel(el).contains(active(el))).toBe(true);
      el.items = [];
      await settled();
      expect(panel(el).textContent).toContain("Nothing here yet.");
      expect(active(el)).toBe(panel(el));
      await userEvent.keyboard("{Escape}");
      expect(active(el)).toBe(cell(el, "2026-12-09"));
    });

    it("closes when the calendar leaves the page", async () => {
      const el = calendar(FULL, 'month="2026-12" openable');
      await userEvent.click(one(el, ".more"));
      const host = el.parentElement as HTMLElement;
      el.remove();
      host.append(el);
      expect(isOpen(el)).toBe(false);
      await userEvent.click(one(el, ".more"));
      expect(isOpen(el)).toBe(true);
    });
  });

  describe("content of the host's", () => {
    it("takes the place of a label, in the month and in the open list", async () => {
      const el = calendar(FULL, 'month="2026-12"', {
        content: '<b slot="item:f1">Slotted</b>',
      });
      const slotted = el.firstElementChild as HTMLElement;
      expect(slotted.assignedSlot?.closest(".item")).toBe(all(el, ".item")[1]);
      expect(slotted.checkVisibility()).toBe(true);
      await userEvent.click(one(el, ".more"));
      expect(slotted.assignedSlot?.closest(".panel")).toBe(panel(el));
      await userEvent.keyboard("{Escape}");
      expect(slotted.assignedSlot?.closest(".item")).not.toBeNull();
    });

    it("is named by the item's place without an id", () => {
      const el = calendar(
        [
          { from: "2026-12-09", label: "A" },
          { from: "2026-12-08", label: "B" },
        ],
        'month="2026-12"',
        { content: '<b slot="item:1">Slotted</b>' },
      );
      expect(el.firstElementChild?.assignedSlot?.closest(".day")).toBe(
        cell(el, "2026-12-08"),
      );
    });
  });

  describe("openable and addable", () => {
    const items = [{ id: 1, label: "A", from: "2026-12-09", to: "2026-12-10" }];

    it("holds text and no buttons without them", async () => {
      const el = calendar(items);
      const log = events(el);
      expect(all(el, ".grid button")).toEqual([]);
      await userEvent.click(bars(el, "A")[0] as HTMLElement);
      await userEvent.click(cell(el, "2026-12-15"));
      expect(log).toEqual([]);
    });

    it("opens the record of an item on every day it runs over", async () => {
      const el = calendar(items, 'month="2026-12" openable addable');
      const log = events(el);
      const bar = bars(el, "A")[0] as HTMLElement;
      await userEvent.click(bar);
      // The part of the bar over its second day belongs to the bar.
      await userEvent.click(bar, {
        position: { x: box(bar).width - 10, y: 5 },
      });
      const rest = cell(el, "2026-12-10").querySelector(".rest") as HTMLElement;
      expect(near(box(rest).top, box(bar).top)).toBe(true);
      rest.focus();
      await userEvent.keyboard("{Enter}");
      const open = `open ${JSON.stringify(items[0])}`;
      expect(log).toEqual([open, open, open]);
    });

    it("adds and opens once for a double click, and not for a click the page cancels", async () => {
      const el = calendar(items, 'month="2026-12" openable addable');
      const log = events(el);
      const all = ["add 2026-12-15", `open ${JSON.stringify(items[0])}`];
      await userEvent.dblClick(cell(el, "2026-12-15"));
      await userEvent.dblClick(bars(el, "A")[0] as HTMLElement);
      expect(log).toEqual(all);
      document.body.addEventListener("click", (event) =>
        event.preventDefault(),
      );
      await userEvent.click(cell(el, "2026-12-22"));
      await userEvent.click(bars(el, "A")[0] as HTMLElement);
      expect(log).toEqual(all);
    });

    it("keeps the buttons of an item and a day whose content changes, for a dialog to give the focus back", async () => {
      const el = calendar(items, 'month="2026-12" openable addable');
      const kept = [
        bars(el, "A")[0],
        cell(el, "2026-12-09").querySelector(".add"),
      ];
      el.items = [
        { ...items[0], label: "A new" },
        { id: 2, label: "B", from: "2026-12-09" },
      ];
      await settled();
      expect([
        bars(el, "A new")[0],
        cell(el, "2026-12-09").querySelector(".add"),
      ]).toEqual(kept);
      expect(drawn(el, "2026-12-09")).toEqual(["A new", "B"]);
    });

    it("adds on the day that is pressed, or on its +", async () => {
      const el = calendar(items, 'month="2026-12" openable addable');
      const log = events(el);
      await userEvent.click(cell(el, "2026-12-15"));
      await userEvent.click(cell(el, "2026-12-15").querySelector(".add")!);
      await userEvent.click(cell(el, "2027-01-01"));
      expect(log).toEqual([
        "add 2026-12-15",
        "add 2026-12-15",
        "add 2027-01-01",
      ]);
      await expect
        .element(
          page.getByRole("button", { name: "Add on Tuesday, December 15" }),
        )
        .toBeInTheDocument();
    });

    it("adds from the list of a day", async () => {
      const el = calendar(FULL, 'month="2026-12" openable addable');
      const log = events(el);
      await userEvent.click(one(el, ".more"));
      await userEvent.click(one(el, ".panel .add"));
      expect(log).toEqual(["add 2026-12-09"]);
      expect(isOpen(el)).toBe(false);
    });
  });

  describe("keyboard", () => {
    it("has one day in the tab order, today or the first", async () => {
      at("2026-12-26T12:00:00Z");
      const el = calendar([], 'month="2026-12" time-zone="UTC"');
      const stops = () =>
        all(el, '.day[tabindex="0"]').map((day) => day.dataset.day);
      expect(stops()).toEqual(["2026-12-26"]);
      el.month = "2027-01";
      await settled();
      expect(stops()).toEqual(["2027-01-01"]);
    });

    it("moves by day and week, and to the ends of the week", async () => {
      const el = calendar([]);
      const day = () => active(el).dataset.day;
      cell(el, "2026-12-09").focus();
      for (const [key, next] of [
        ["ArrowRight", "2026-12-10"],
        ["ArrowDown", "2026-12-17"],
        ["ArrowLeft", "2026-12-16"],
        ["ArrowUp", "2026-12-09"],
        ["End", "2026-12-12"],
        ["ArrowRight", "2026-12-13"],
        ["ArrowLeft", "2026-12-12"],
        ["Home", "2026-12-06"],
      ]) {
        await userEvent.keyboard(`{${key}}`);
        expect(day()).toBe(next);
      }
      expect(all(el, '.day[tabindex="0"]')).toHaveLength(1);
    });

    it("moves the other way in a right-to-left page", async () => {
      const el = calendar([], 'month="2026-12"', { around: 'dir="rtl"' });
      cell(el, "2026-12-09").focus();
      await userEvent.keyboard("{ArrowLeft}");
      expect(active(el).dataset.day).toBe("2026-12-10");
      await userEvent.keyboard("{ArrowRight}{ArrowRight}");
      expect(active(el).dataset.day).toBe("2026-12-08");
    });

    it("goes on into the months around it and fires month", async () => {
      const el = calendar([]);
      const log = events(el);
      cell(el, "2026-12-31").focus();
      // January 1 and 2 show already.
      await userEvent.keyboard("{ArrowRight}{ArrowRight}");
      expect(log).toEqual([]);
      await userEvent.keyboard("{ArrowRight}");
      expect(log).toEqual(["month 2027-01"]);
      expect(active(el).dataset.day).toBe("2027-01-03");
      await userEvent.keyboard("{PageDown}");
      expect(active(el).dataset.day).toBe("2027-02-03");
      await userEvent.keyboard("{PageUp}{PageUp}");
      expect(active(el).dataset.day).toBe("2026-12-03");
      expect(log.at(-1)).toBe("month 2026-12");
    });

    it("tabs from the day to what it holds, then out", async () => {
      const el = calendar(FULL, 'month="2026-12" openable addable');
      cell(el, "2026-12-09").focus();
      const keys = [];
      for (let press = 0; press < 5; press++) {
        await userEvent.tab();
        keys.push(active(el).dataset.key);
      }
      expect(keys).toEqual([
        "item:f0",
        "item:f1",
        "item:f2",
        "more:2026-12-09",
        "add:2026-12-09",
      ]);
      await userEvent.keyboard("{ArrowDown}");
      expect(active(el).dataset.day).toBe("2026-12-16");
    });

    it("adds with Enter and Space on a day", async () => {
      const el = calendar([], 'month="2026-12" addable');
      const log = events(el);
      cell(el, "2026-12-09").focus();
      await userEvent.keyboard("{Enter} ");
      expect(log).toEqual(["add 2026-12-09", "add 2026-12-09"]);
    });

    it("keeps the focus when the items are replaced", async () => {
      const items = [{ id: "a", label: "A", from: "2026-12-09" }];
      const el = calendar(items, 'month="2026-12" openable');
      bars(el, "A")[0]?.focus();
      el.items = [
        { id: "b", label: "B", from: "2026-12-09" },
        { ...items[0], label: "A new" },
      ];
      await settled();
      expect(active(el).textContent).toContain("A new");
      expect(active(el).tabIndex).toBe(0);
      el.items = [];
      await settled();
      expect(active(el)).toBe(cell(el, "2026-12-09"));
    });

    it("doesn't take keys with a modifier", async () => {
      const el = calendar([]);
      cell(el, "2026-12-09").focus();
      await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
      expect(active(el).dataset.day).toBe("2026-12-09");
    });
  });

  it("holds only stops the Tab key reaches in every browser", async () => {
    const el = calendar(FULL, 'month="2026-12" openable addable');
    await userEvent.click(one(el, ".more"));
    await userEvent.tab();
    expect(active(el).dataset.key).toBe("item:f1");
    await userEvent.tab({ shift: true });
    await userEvent.tab({ shift: true });
    expect(active(el).dataset.key).toBe("add:2026-12-09");
  });

  describe("narrow", () => {
    const items = [
      { id: "a", label: "A", from: "2026-11-20", to: "2026-12-02" },
      { id: "b", label: "B", from: "2026-12-02T09:00" },
      { id: "c", label: "C", from: "2026-12-09", to: "2026-12-10" },
      ...FULL,
    ];
    const narrow = (attributes = "") =>
      calendar(items, `month="2026-12" ${attributes}`, { width: 340 });

    it("is a small month with up to three dots a day, over a list of the days that have something", async () => {
      const el = narrow();
      await expect.poll(() => el.matches(":state(narrow)")).toBe(true);
      expect(all(el, ".grid .item")).toEqual([]);
      const dots = (day: string) =>
        cell(el, day).querySelectorAll(".dot").length;
      expect([dots("2026-12-01"), dots("2026-12-02")]).toEqual([1, 2]);
      expect([dots("2026-12-09"), dots("2026-12-11")]).toEqual([3, 0]);
      await expect
        .element(
          page.getByRole("gridcell", {
            name: /^Wednesday, December 9, Dec 9 . 10 C, Full 0, Full 1, 4 more$/,
          }),
        )
        .toBeInTheDocument();
      expect(headings(el)).toEqual([
        "Tuesday, December 1",
        "Wednesday, December 2",
        "Wednesday, December 9",
      ]);
      expect(all(el, ".list .row")).toHaveLength(9);
      expect(el.offsetWidth).toBe(340);
      expect(one(el, ".grid").scrollWidth).toBeLessThanOrEqual(340);
    });

    it("lists the day that is pressed, then all days again", async () => {
      const el = narrow("addable");
      const log = events(el);
      await expect.poll(() => el.matches(":state(narrow)")).toBe(true);
      await userEvent.click(cell(el, "2026-12-10"));
      expect(headings(el)).toEqual(["Thursday, December 10"]);
      expect(all(el, ".list .row")).toHaveLength(1);
      expect(
        all(el, '[aria-selected="true"]').map((day) => day.dataset.day),
      ).toEqual(["2026-12-10"]);
      await userEvent.click(cell(el, "2026-12-11"));
      expect(one(el, ".list").textContent).toContain("Nothing here yet.");
      expect(log).toEqual([]);
      await userEvent.click(one(el, ".list .add"));
      expect(log).toEqual(["add 2026-12-11"]);
      await userEvent.click(
        page.getByRole("button", { name: "Show all days" }),
      );
      expect(headings(el)).toHaveLength(3);
      expect(all(el, '[aria-selected="true"]')).toEqual([]);
    });

    it("goes to the month of a day outside it, with that day picked", async () => {
      const el = narrow();
      const log = events(el);
      await expect.poll(() => el.matches(":state(narrow)")).toBe(true);
      await userEvent.click(cell(el, "2027-01-01"));
      expect(log).toEqual(["month 2027-01"]);
      expect(headings(el)).toEqual(["Friday, January 1"]);
      expect(active(el).dataset.day).toBe("2027-01-01");
      await userEvent.click(page.getByRole("button", { name: "Next month" }));
      expect(headings(el)).toEqual([]);
      expect(one(el, ".list").textContent).toBe("Nothing here yet.");
    });

    it("opens an item from its list, and picks with the keyboard", async () => {
      const el = narrow("openable");
      const log = events(el);
      await expect.poll(() => el.matches(":state(narrow)")).toBe(true);
      cell(el, "2026-12-01").focus();
      await userEvent.keyboard("{ArrowRight}{Enter}");
      expect(headings(el)).toEqual(["Wednesday, December 2"]);
      expect(active(el).dataset.day).toBe("2026-12-02");
      await userEvent.click(all(el, ".list .row")[1] as HTMLElement);
      expect(log).toEqual([`open ${JSON.stringify(items[1])}`]);
    });

    it("takes its form from the room it is given, not from what it holds", async () => {
      const el = calendar(items);
      const row = el.parentElement as HTMLElement;
      row.style.display = "flex";
      expect(el.offsetWidth).toBe(1000);
      row.style.cssText = "width: max-content";
      await expect.poll(() => el.matches(":state(narrow)")).toBe(true);
      const { offsetWidth } = el;
      el.items = [{ label: "A long name ".repeat(30), from: "2026-12-09" }];
      await settled();
      expect(el.offsetWidth).toBe(offsetWidth);
    });

    it("turns without an error of its observer", async () => {
      const errors: string[] = [];
      const listen = (event: ErrorEvent) => void errors.push(event.message);
      addEventListener("error", listen);
      const el = calendar(items);
      (el.parentElement as HTMLElement).style.width = "340px";
      await expect.poll(() => el.matches(":state(narrow)")).toBe(true);
      await new Promise(requestAnimationFrame);
      removeEventListener("error", listen);
      expect(errors).toEqual([]);
    });

    it("turns with the room it gets", async () => {
      const el = narrow();
      const host = el.parentElement as HTMLElement;
      await expect.poll(() => el.matches(":state(narrow)")).toBe(true);
      // A scrollbar that comes and goes doesn't turn it back.
      host.style.width = "655px";
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      expect(el.matches(":state(narrow)")).toBe(true);
      host.style.width = "680px";
      await expect.poll(() => el.matches(":state(narrow)")).toBe(false);
      expect(all(el, ".list *")).toEqual([]);
      expect(drawn(el, "2026-12-09").at(-1)).toBe("4 more");
      // A hidden one keeps what it was.
      host.style.width = "340px";
      await expect.poll(() => el.matches(":state(narrow)")).toBe(true);
      host.hidden = true;
      await new Promise(requestAnimationFrame);
      expect(el.matches(":state(narrow)")).toBe(true);
    });
  });

  describe("words", () => {
    it("writes its dates in the nearest language, and its words from attributes", () => {
      const el = calendar(
        [...FULL, { label: "Kurs", from: "2026-12-01T18:00" }],
        'month="2026-12" more-label="noch {count}" today-label="Heute" next-label="Weiter"',
        { around: 'lang="de"' },
      );
      expect(title(el)).toBe("Dezember 2026");
      expect(one(el, ".name").getAttribute("aria-label")).toBe("Sonntag");
      expect(drawn(el, "2026-12-01")).toEqual(["18:00", "Kurs"]);
      expect(one(el, ".more").textContent).toBe("noch 3");
      expect(one(el, ".now").textContent).toBe("Heute");
      expect(one(el, ".next").getAttribute("aria-label")).toBe("Weiter");
    });

    it.each(["fr", "ar-EG", "fa", "th", "ja", "x"])(
      "is a month of the Gregorian calendar in %s",
      (language) => {
        const el = calendar(FULL, 'month="2026-12"', {
          around: `lang="${language}"`,
        });
        expect(days(el)).toHaveLength(35);
        const year = new Intl.NumberFormat(language === "x" ? "en" : language, {
          useGrouping: false,
        }).format(2026);
        expect(title(el)).toContain(year);
        if (language === "fr") expect(title(el)).toBe("Décembre 2026");
      },
    );
  });

  it.each(["Mars/Olympus", "", "America/Los_Angeles"])(
    "shows a month with the time zone %s",
    (zone) => {
      const el = calendar(FULL, `month="2026-12" time-zone="${zone}"`);
      expect(drawn(el, "2026-12-09")).toHaveLength(4);
    },
  );

  it("leaves the time to the tooltip where a day has no room for both", async () => {
    const el = calendar(
      [{ label: "Class", from: "2026-12-09T18:00", to: "2026-12-09T20:00" }],
      'month="2026-12"',
      { width: 890 },
    );
    expect(one(el, ".time").checkVisibility()).toBe(false);
    expect(plain(one(el, ".item .label").title)).toBe("6:00 – 8:00 PM Class");
    (el.parentElement as HTMLElement).style.width = "910px";
    await expect.poll(() => one(el, ".time").checkVisibility()).toBe(true);
  });

  it("takes its name from an element in the page", () => {
    mount('<h2 id="heading">Bookings of the shop</h2>');
    const el = calendar([], 'month="2026-12" aria-labelledby="heading"');
    expect(one(el, ".grid").getAttribute("aria-label")).toBe(
      "Bookings of the shop, December 2026",
    );
  });

  it("shows every item on paper", () => {
    const el = calendar(FULL);
    dispatchEvent(new Event("beforeprint"));
    expect(drawn(el, "2026-12-09")).toHaveLength(6);
    dispatchEvent(new Event("afterprint"));
    expect(drawn(el, "2026-12-09")).toHaveLength(4);
  });

  it("gives every control a target of 24px", () => {
    const el = calendar(
      [...FULL, { label: "Class", from: "2026-12-01T18:00" }],
      'month="2026-12" openable addable',
    );
    for (const button of all(el, ".grid button, .head swell-button")) {
      expect(box(button).height).toBeGreaterThanOrEqual(24);
      expect(box(button).width).toBeGreaterThanOrEqual(24);
    }
  });

  it("takes its corners from its token, and drops its frame with plain", () => {
    configure({ components: { calendar: { border: { radius: "3px" } } } });
    const el = calendar([]);
    expect(getComputedStyle(el).borderTopLeftRadius).toBe("3px");
    el.setAttribute("appearance", "plain");
    expect(getComputedStyle(el).borderTopWidth).toBe("0px");
  });

  it.skipIf(!emulatesForcedColors)(
    "frames its bars and highlights today in forced colors",
    async () => {
      const today = new Date();
      const el = calendar(
        [{ label: "A", from: today.toLocaleDateString("en-CA") }],
        "",
      );
      await inForcedColors(() => {
        expect(
          getComputedStyle(bars(el, "A")[0] as Element).borderTopWidth,
        ).toBe("1px");
        expect(
          getComputedStyle(one(el, "[aria-current] .number")).backgroundColor,
        ).toBe(probe("Highlight"));
      });
    },
  );
});

/** Text with plain spaces: some browsers put narrow ones around "PM" and dashes. */
function plain(text: string | null): string {
  return (text ?? "").replace(/\s/g, " ");
}

/** How many days a bar covers in its week. */
function spanOf(bar: HTMLElement | undefined): number {
  return Number(bar?.style.getPropertyValue("--_swell-calendar-span"));
}
