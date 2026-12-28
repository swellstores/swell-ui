import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  emulatesForcedColors,
  inForcedColors,
  mount,
  probe,
  tabFromField,
} from "../../../testing/probe.ts";
import type { SwellInput } from "../input/input.ts";
import type { SwellSelect } from "../select/select.ts";
import type { SwellTable, TableColumn, TableRow } from "./table.ts";
import "../dialog/dialog.ts";
import "./table.ts";

const COLUMNS: TableColumn[] = [
  { id: "number", label: "Number" },
  { id: "customer", label: "Customer", value: "customer.name" },
  { id: "cost", label: "Cost", format: (cost: number) => `$${cost}` },
  { id: "due", label: "Due", type: "date" },
  { id: "actions", label: "" },
];
const ROWS: TableRow[] = [
  {
    id: "a",
    number: "R-10",
    customer: { name: "José Núñez" },
    cost: 9,
    due: "2027-01-31",
    rush: true,
  },
  { id: "b", number: "R-9", customer: null, cost: 120, due: null },
  {
    id: "c",
    number: "r-11",
    customer: { name: "Anna Kowalski" },
    cost: null,
    due: "2026-12-01",
  },
];

/** Enough records for a narrow table to offer their order. */
const MANY = [...ROWS, { id: "d" }, { id: "e" }];

const table = (
  attributes = "",
  rows: TableRow[] = ROWS,
  { width = 900, columns = COLUMNS, content = "" } = {},
) => {
  const el = mount(
    `<div style="width: ${width}px" lang="en"><swell-table aria-label="Repairs" ${attributes}>${content}</swell-table></div>`,
  ).firstElementChild as SwellTable;
  el.columns = columns;
  el.rows = rows;
  return el;
};
const part = <T extends HTMLElement>(el: Element, selector: string) =>
  el.shadowRoot?.querySelector(selector) as T;
const parts = (el: Element, selector: string) => [
  ...(el.shadowRoot?.querySelectorAll<HTMLElement>(selector) ?? []),
];
const lines = (el: Element) => parts(el, "tbody tr");
/** The text of the cells of column `index`, from the top. */
const column = (el: Element, index = 0) =>
  lines(el).map(
    (tr) => tr.children[index]?.querySelector(".text")?.textContent,
  );
const heading = (name: string) => page.getByRole("button", { name });
const many = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    id: index,
    number: `R-${index}`,
    cost: index,
  }));
const tick = () => new Promise((resolve) => setTimeout(resolve));
const picker = () => page.getByRole("combobox", { name: "Filter" });
/** Chooses from the picker of the filters, by name and number. */
const pick = async (name: string) => {
  await picker().click();
  await page.getByRole("option", { name, exact: true }).click();
  await tick();
};
const search = async (el: Element, text: string) => {
  const field = part<SwellInput>(el, ".search");
  field.value = text;
  field.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
  await tick();
};
const events = (el: Element, name: string) => {
  const heard: unknown[] = [];
  el.addEventListener(name, (event) =>
    heard.push((event as CustomEvent).detail),
  );
  return heard;
};

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe("swell-table", () => {
  describe("cells", () => {
    it("reads fields, fields inside fields and functions, and writes nothing for an empty value", async () => {
      const el = table("", ROWS, {
        columns: [
          ...COLUMNS,
          { id: "both", label: "Both", value: (row) => `${row.id}${row.cost}` },
        ],
      });
      await tick();
      expect(column(el, 0)).toEqual(["R-10", "R-9", "r-11"]);
      expect(column(el, 1)).toEqual(["José Núñez", "", "Anna Kowalski"]);
      expect(column(el, 2)).toEqual(["$9", "$120", ""]);
      expect(column(el, 5)).toEqual(["a9", "b120", "cnull"]);
    });

    it("writes numbers and dates in the language of the page, a day as that day everywhere", async () => {
      const el = table("", [{ n: 1234.5, d: "2027-01-31", at: new Date(0) }], {
        columns: [
          { id: "n", label: "N" },
          { id: "d", label: "D", type: "date" },
          { id: "at", label: "At" },
        ],
      });
      el.lang = "de";
      await tick();
      expect(column(el, 0)).toEqual(["1.234,5"]);
      expect(column(el, 1)).toEqual(["31.01.2027"]);
      expect(column(el, 2)[0]).toMatch(/19(69|70)$/);
    });

    it("writes a month as that month everywhere", async () => {
      const el = table("", [{ m: "2026-12" }, { m: "2027-01-01" }], {
        columns: [{ id: "m", label: "M", type: "date" }],
      });
      await tick();
      expect(column(el)).toEqual(["Dec 2026", "Jan 1, 2027"]);
      expect(el.toCSV()).toBe("M\r\n2026-12\r\n2027-01-01\r\n");
    });

    it("writes numbers, also those in a text, with the options of `format`", async () => {
      const el = table("", [{ cost: 1234.5 }, { cost: "9" }, { cost: null }], {
        columns: [
          {
            id: "cost",
            label: "Cost",
            format: { style: "currency", currency: "USD" },
          },
        ],
      });
      await tick();
      expect(column(el)).toEqual(["$1,234.50", "$9.00", ""]);
      expect(el.toCSV()).toBe("Cost\r\n1234.5\r\n9\r\n\r\n");
    });

    it("says nothing for a date that isn't one", async () => {
      const el = table("", [{ due: new Date("soon") }], {
        columns: [{ id: "due", label: "Due", type: "date" }],
      });
      await tick();
      expect(column(el)).toEqual([""]);
    });

    it("shows a dash in an empty cell, which the search, the CSV and screen readers skip", async () => {
      const el = table('search="Find"', ROWS, {
        content: '<b slot="cost:c">Free</b>',
      });
      await tick();
      const before = lines(el).map((tr) =>
        [...tr.children].map(
          (cell) =>
            getComputedStyle(
              cell.querySelector(".value") as Element,
              "::before",
            ).content,
        ),
      );
      const none = Array(5).fill("none");
      // The column of buttons has no heading to say what's missing.
      const dash = `"—" / ""`;
      expect(before).toEqual([
        none,
        ["none", dash, "none", dash, "none"],
        none,
      ]);
      expect(column(el, 1)[1]).toBe("");
      expect(el.toCSV()).not.toContain("—");
      await search(el, "—");
      expect(lines(el)).toHaveLength(0);
    });

    it("sets off the first cell of a row, and names its parts for the host", async () => {
      const el = table("loading", []);
      await tick();
      const names = (selector: string) =>
        parts(el, selector).map((each) => each.getAttribute("part"));
      expect(new Set(names("tbody tr"))).toEqual(new Set(["row"]));
      expect(new Set(names("tbody tr > *"))).toEqual(new Set(["cell"]));
      el.rows = ROWS;
      await tick();
      expect(names("thead tr > *")).toEqual(Array(5).fill("heading"));
      expect(names("tbody tr")).toEqual(Array(3).fill("row"));
      expect(names("tbody tr > *")).toEqual(Array(15).fill("cell"));
      const weights = [...(lines(el)[0]?.children ?? [])].map(
        (cell) => getComputedStyle(cell).fontWeight,
      );
      expect(weights).toEqual(["500", "400", "400", "400", "400"]);
    });

    it("aligns numbers and a column without a heading to the end", async () => {
      const el = table();
      await tick();
      const aligns = [...(lines(el)[0]?.children ?? [])].map(
        (cell) => getComputedStyle(cell).textAlign,
      );
      expect(aligns).toEqual(["start", "start", "end", "start", "end"]);
    });

    it("cuts a long text after two lines, and its title says the rest", async () => {
      const text = "A cabinet with forty drawers of which the third one sticks";
      const el = table("", [{ number: text }]);
      await tick();
      const cell = lines(el)[0]?.firstElementChild as HTMLElement;
      expect(cell.title).toBe(text);
      expect(cell.className).toContain("long");
    });

    it("shows what is slotted for a cell, also when it comes later, and its text again after", async () => {
      const el = table("openable", ROWS, {
        content: '<b slot="customer:a">Mr. Núñez</b>',
      });
      await tick();
      const cell = () => lines(el)[0]?.children[1] as HTMLElement;
      expect(
        (cell().querySelector("slot") as HTMLSlotElement).assignedElements(),
      ).toEqual([el.firstElementChild]);
      el.firstElementChild?.remove();
      await tick();
      expect(cell().querySelector(".text")?.textContent).toBe("José Núñez");
      el.insertAdjacentHTML("beforeend", '<b slot="number:a">Ten</b>');
      await expect
        .poll(() =>
          lines(el)[0]?.querySelector(".open")?.getAttribute("aria-label"),
        )
        .toBe("R-10");
    });

    it("takes null for any of its lists and skips null records", async () => {
      const el = table("", [null as unknown as TableRow, ...ROWS]);
      await tick();
      expect(lines(el)).toHaveLength(3);
      el.rows = null;
      el.columns = undefined;
      el.filters = null;
      await tick();
      expect(lines(el)).toHaveLength(0);
      expect(part(el, ".empty").checkVisibility()).toBe(true);
    });
  });

  describe("sort", () => {
    it("follows the attribute: text by its numbers, numbers and dates by value, empty values last either way", async () => {
      const el = table('sort="number"');
      await tick();
      expect(column(el)).toEqual(["R-9", "R-10", "r-11"]);
      const orders: [string, string[]][] = [
        ["-number", ["r-11", "R-10", "R-9"]],
        ["cost", ["R-10", "R-9", "r-11"]],
        ["-cost", ["R-9", "R-10", "r-11"]],
        ["due", ["r-11", "R-10", "R-9"]],
        ["-due", ["R-10", "r-11", "R-9"]],
        ["-customer", ["R-10", "r-11", "R-9"]],
        ["nothing", ["R-10", "R-9", "r-11"]],
      ];
      for (const [sort, numbers] of orders) {
        el.sort = sort;
        await tick();
        expect(column(el), sort).toEqual(numbers);
      }
    });

    it("sorts by a press of a heading, the other way by the next, and tells", async () => {
      const el = table();
      const heard = events(el, "sort");
      await heading("Cost").click();
      expect(el.sort).toBe("-cost");
      await expect
        .element(page.getByRole("columnheader", { name: "Cost" }))
        .toHaveAttribute("aria-sort", "descending");
      await heading("Cost").click();
      expect(column(el)).toEqual(["R-10", "R-9", "r-11"]);
      await heading("Number").click();
      expect(el.getAttribute("sort")).toBe("number");
      expect(parts(el, "[aria-sort]")).toHaveLength(1);
      expect(heard).toEqual([
        { sort: "-cost" },
        { sort: "cost" },
        { sort: "number" },
      ]);
    });

    it("sorts by the keyboard and keeps the focus on the heading", async () => {
      const field = tabFromField();
      const el = table();
      await tick();
      field.focus();
      await userEvent.tab();
      await userEvent.keyboard("{Enter}");
      expect(el.sort).toBe("number");
      await userEvent.keyboard(" ");
      expect(el.sort).toBe("-number");
      expect(el.shadowRoot?.activeElement?.textContent).toBe("Number");
    });

    it("has no button for a column with `sortable: false` or without a heading", async () => {
      const el = table("", ROWS, {
        columns: [
          { id: "number", label: "Number", sortable: false },
          { id: "actions", label: "" },
        ],
      });
      await tick();
      expect(parts(el, "thead button")).toHaveLength(0);
      expect(parts(el, "thead th")).toHaveLength(1);
    });
  });

  describe("search and filters", () => {
    it("names a search that the host gives no label", async () => {
      const el = table("search");
      await tick();
      const input = part<HTMLInputElement>(el, ".search input");
      expect([input.ariaLabel, input.placeholder]).toEqual([
        "Search",
        "Search",
      ]);
    });

    it("finds every word in what the cells say, whatever the case and the accents", async () => {
      const el = table('search="Find a repair"');
      await tick();
      const finds: [string, string[]][] = [
        ["nunez jose", ["R-10"]],
        ["$120", ["R-9"]],
        ["dec 2026", ["r-11"]],
        ["  ", ["R-10", "R-9", "r-11"]],
        ["jose anna", []],
      ];
      for (const [text, numbers] of finds) {
        await search(el, text);
        expect(column(el), text).toEqual(numbers);
      }
    });

    it("keeps the chosen filter when only its label changes, such as with a number in it", async () => {
      const el = table();
      const filters = (label: string) => [
        { label: "Cheap", match: ({ cost }: TableRow) => cost < 100 },
        { label, match: ({ rush }: TableRow) => Boolean(rush) },
      ];
      el.filters = filters("Rush (1)");
      await pick("Rush (1) 1");
      el.filters = filters("Rush (2)");
      await tick();
      expect(column(el)).toEqual(["R-10"]);
      el.filters = [];
      await tick();
      expect(lines(el)).toHaveLength(3);
    });

    it("keeps the typing and the choice of a filter to itself", async () => {
      const el = table('search="Find a repair"');
      el.filters = [{ label: "Dear", match: ({ cost }) => cost !== 120 }];
      const heard = events(el.parentElement as Element, "input");
      await pick("Dear 2");
      expect(lines(el)).toHaveLength(2);
      await userEvent.type(part(el, ".search input"), "anna");
      await expect.poll(() => lines(el).length).toBe(1);
      expect(heard).toEqual([]);
    });

    it("clears the search by its button, which shows only then", async () => {
      const el = table('search="Find a repair"');
      await tick();
      expect(part(el, ".clear").checkVisibility()).toBe(false);
      await search(el, "anna");
      await page.getByRole("button", { name: "Clear" }).click();
      expect(lines(el)).toHaveLength(3);
      expect(el.shadowRoot?.activeElement?.tagName).toBe("INPUT");
      expect(part(el, ".clear").checkVisibility()).toBe(false);
    });

    it("has a picker of all rows and of each filter, with their numbers in its list, and keeps the choice by its label", async () => {
      const el = table();
      el.filters = [
        { label: "Rush", match: ({ rush }) => Boolean(rush) },
        { label: "Free", match: ({ cost }) => cost === 0 },
      ];
      await expect.element(picker()).toHaveTextContent("All");
      await picker().click();
      await expect
        .element(page.getByRole("option", { name: "All 3", selected: true }))
        .toBeVisible();
      await expect
        .element(page.getByRole("option", { name: "Free 0" }))
        .toBeVisible();
      await userEvent.keyboard("{Escape}");
      await pick("Rush 1");
      expect(column(el)).toEqual(["R-10"]);
      await expect.element(picker()).toHaveTextContent("Rush");
      el.filters = [
        { label: "Cheap", match: ({ cost }) => cost < 100 },
        { label: "Rush", match: ({ rush }) => Boolean(rush) },
      ];
      el.rows = ROWS.map((row) => ({ ...row, rush: row.id !== "a" }));
      await tick();
      expect(column(el)).toEqual(["R-9", "r-11"]);
      el.filters = [];
      await tick();
      expect(lines(el)).toHaveLength(3);
      expect(part(el, ".filter").checkVisibility()).toBe(false);
    });

    it("chooses a filter by the keyboard, before the search in the order of the page", async () => {
      const field = tabFromField();
      const el = table('search="Find a repair"');
      el.filters = [{ label: "Rush", match: ({ rush }) => Boolean(rush) }];
      await tick();
      field.focus();
      await userEvent.tab();
      const filter = part(el, ".filter");
      expect(el.shadowRoot?.activeElement).toBe(filter);
      await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");
      await tick();
      expect(column(el)).toEqual(["R-10"]);
      expect(el.shadowRoot?.activeElement).toBe(filter);
      await userEvent.tab();
      expect(el.shadowRoot?.activeElement?.tagName).toBe("INPUT");
    });

    it("draws the picker, the search and the actions in one line, the search over what is left, without borders until they have the focus", async () => {
      const el = table('search="Find a repair" download="x.csv"');
      el.filters = [{ label: "Rush", match: () => true }];
      await tick();
      const boxes = [".filter", ".search", ".download"].map((selector) =>
        part(el, selector).getBoundingClientRect(),
      ) as [DOMRect, DOMRect, DOMRect];
      const middles = boxes.map(({ top, bottom }) => (top + bottom) / 2);
      expect(new Set(middles).size).toBe(1);
      expect(boxes[0].right).toBeLessThan(boxes[1].left);
      expect(boxes[1].width).toBeGreaterThan(500);
      expect(boxes[2].left - boxes[1].right).toBeLessThan(10);
      const frame = part(part(el, ".search"), '[part="frame"]');
      const border = () => getComputedStyle(frame).borderTopColor;
      expect(border()).toBe("rgba(0, 0, 0, 0)");
      await page.getByRole("searchbox").click();
      await expect.poll(border).toBe(probe("var(--swell-focus-color)"));
    });

    it("says that nothing matches, with a button that shows all again", async () => {
      const el = table('search="Find a repair"');
      el.filters = [{ label: "Rush", match: ({ rush }) => Boolean(rush) }];
      await pick("Rush 1");
      await search(el, "zebra");
      expect(part(el, ".none").checkVisibility()).toBe(true);
      expect(part(el, "table").checkVisibility()).toBe(false);
      await expect
        .poll(() => part(el, ".announcement")?.textContent)
        .toBe("Nothing matches.");
      await page.getByRole("button", { name: "Show all" }).click();
      expect(lines(el)).toHaveLength(3);
      await expect.element(picker()).toHaveTextContent("All");
      expect(el.shadowRoot?.activeElement?.tagName).toBe("INPUT");
    });
  });

  describe("pages", () => {
    it("shows 50 rows, then the next ones, and takes the focus to them after the last", async () => {
      const el = table("", many(120));
      await tick();
      expect(lines(el)).toHaveLength(50);
      expect(part(el, ".count").textContent).toBe("50 of 120");
      await page.getByRole("button", { name: "Show 50 more" }).click();
      await page.getByRole("button", { name: "Show 20 more" }).click();
      expect(lines(el)).toHaveLength(120);
      expect(part(el, ".foot").checkVisibility()).toBe(false);
      expect(part(el, ".more").checkVisibility()).toBe(false);
      expect(el.shadowRoot?.activeElement).toBe(lines(el)[100]);
    });

    it("always says how many rows there are, in the host's words, and says it to screen readers after a search", async () => {
      const el = table(
        'search="Find" total-label="{count} repair | {count} repairs"',
      );
      await tick();
      const foot = part(el, ".foot");
      expect(foot.checkVisibility()).toBe(true);
      expect(foot.innerText.trim()).toBe("3 repairs");
      await search(el, "r-1");
      expect(foot.innerText.trim()).toBe("2 repairs");
      await expect
        .poll(() => part(el, ".announcement")?.textContent)
        .toBe("2 repairs");
      await search(el, "kowalski");
      expect(foot.innerText.trim()).toBe("1 repair");
      await search(el, "zebra");
      expect(foot.checkVisibility()).toBe(false);
      el.rows = [];
      await tick();
      expect(foot.checkVisibility()).toBe(false);
    });

    it("says how many there are to screen readers only, without words for it", async () => {
      const el = table('search="Find"');
      await tick();
      await search(el, "kowalski");
      expect(part(el, ".foot").checkVisibility()).toBe(false);
      await expect
        .poll(() => part(el, ".announcement")?.textContent)
        .toBe("1 of 1");
    });

    it("cuts a long filter in its picker instead of drawing it over the search", async () => {
      const el = table('search="Find"', ROWS, { width: 340 });
      el.filters = [
        {
          label: "Waiting for the customer to say yes",
          match: () => true,
        },
      ];
      await pick("Waiting for the customer to say yes 3");
      const picker = part(el, ".filter");
      const box = picker.getBoundingClientRect();
      const chevron = part(picker, ".chevron").getBoundingClientRect();
      expect(chevron.right).toBeLessThanOrEqual(box.right);
      expect(box.right).toBeLessThanOrEqual(
        part(el, ".search").getBoundingClientRect().left,
      );
    });

    it("keeps the number of rows while the records are replaced, and starts again after a search", async () => {
      const el = table('page-size="10" search="Find"', many(40));
      await page.getByRole("button", { name: "Show 10 more" }).click();
      el.rows = many(41);
      await tick();
      expect(lines(el)).toHaveLength(20);
      await search(el, "R-");
      expect(lines(el)).toHaveLength(10);
    });

    it.each(["", "0", "-3", "many"])(
      "takes 50 for a page size of %j",
      async (size) => {
        const el = table(`page-size="${size}"`, many(60));
        await tick();
        expect(lines(el)).toHaveLength(50);
      },
    );
  });

  describe("openable", () => {
    it("opens a row by a press anywhere on it, and not one that isn't openable", async () => {
      const el = table("openable");
      const heard = events(el.parentElement as Element, "open");
      await tick();
      lines(el)[1]?.querySelectorAll("td")[1]?.click();
      await tick();
      expect(heard).toEqual([{ row: ROWS[1] }]);
      el.openable = false;
      await tick();
      lines(el)[1]?.querySelectorAll("td")[1]?.click();
      await tick();
      expect(heard).toHaveLength(1);
      expect(parts(el, ".open")).toHaveLength(0);
    });

    it("has one button per row for the keyboard, named by the first text there is", async () => {
      const el = table("openable", [ROWS[0] as TableRow, { cost: 5 }]);
      const heard = events(el, "open");
      await expect
        .element(page.getByRole("button", { name: "R-10" }))
        .toBeVisible();
      part(el, "tbody .open").focus();
      await userEvent.keyboard("{Enter}");
      await tick();
      await userEvent.tab();
      expect(el.shadowRoot?.activeElement?.getAttribute("aria-label")).toBe(
        "$5",
      );
      await userEvent.keyboard(" ");
      await tick();
      expect(heard).toEqual([{ row: ROWS[0] }, { row: { cost: 5 } }]);
    });

    it("keeps its cells in place under the pointer and the focus", async () => {
      const el = table("openable");
      await tick();
      const [row] = lines(el);
      const places = () =>
        [...(row?.children ?? [])].map(
          (cell) => (cell as HTMLElement).offsetLeft,
        );
      const before = places();
      await userEvent.hover(row as HTMLElement);
      row?.querySelector<HTMLElement>(".open")?.focus();
      expect(places()).toEqual(before);
    });

    it("leaves a control in a cell its own press, and stays closed when the press is cancelled", async () => {
      const el = table("openable", ROWS, {
        content:
          '<button slot="actions:a"><i>Done</i></button><span slot="customer:a"><a href="#here">José</a></span><b slot="number:b">R-9</b>',
      });
      const heard = events(el, "open");
      await tick();
      el.querySelector("i")?.click();
      el.querySelector("a")?.click();
      await tick();
      expect(heard).toEqual([]);
      el.addEventListener("click", (event) => event.preventDefault(), {
        once: true,
      });
      el.querySelector("b")?.click();
      await tick();
      expect(heard).toEqual([]);
      el.querySelector("b")?.click();
      await tick();
      expect(heard).toEqual([{ row: ROWS[1] }]);
    });

    it("opens once for a double click, and not for a press in a cell's dialog", async () => {
      const el = table("openable", ROWS, {
        content:
          '<swell-dialog slot="actions:a" heading="Delete it?"><p>Text</p></swell-dialog>',
      });
      const heard = events(el, "open");
      await tick();
      await userEvent.dblClick(lines(el)[1]?.children[2] as Element);
      await tick();
      expect(heard).toEqual([{ row: ROWS[1] }]);
      const dialog = el.querySelector("swell-dialog") as HTMLElement;
      dialog.setAttribute("open", "");
      part(dialog, "dialog").click();
      el.querySelector("p")?.click();
      await tick();
      expect(heard).toHaveLength(1);
    });

    it("stays closed after a drag that selects text", async () => {
      const el = table("openable");
      const heard = events(el, "open");
      await tick();
      const cell = lines(el)[0]?.children[1] as HTMLElement;
      const at = (type: string, clientX: number) =>
        cell.dispatchEvent(
          new PointerEvent(type, {
            clientX,
            detail: 1,
            bubbles: true,
            composed: true,
          }),
        );
      at("pointerdown", 100);
      at("click", 160);
      await tick();
      expect(heard).toEqual([]);
      at("pointerdown", 100);
      at("click", 102);
      await tick();
      expect(heard).toHaveLength(1);
    });
  });

  describe("while in use", () => {
    it("keeps the rows, and the focus in them, when records are replaced, moved and removed", async () => {
      const el = table("openable");
      await tick();
      const [a, b, c] = lines(el);
      const [one, two, three] = ROWS as [TableRow, TableRow, TableRow];
      const open = (tr?: Element) => tr?.querySelector<HTMLElement>(".open");
      open(b)?.focus();
      el.rows = [three, one, { ...two, number: "R-9b" }];
      await tick();
      expect(lines(el)).toEqual([c, a, b]);
      expect(column(el)).toEqual(["r-11", "R-10", "R-9b"]);
      expect(el.shadowRoot?.activeElement).toBe(open(b));
      el.rows = [three, one];
      await tick();
      expect(el.shadowRoot?.activeElement).toBe(open(a));
    });

    it("draws records without an id and with the same id", async () => {
      const el = table("", [
        { number: "1" },
        { number: "2" },
        { id: 7, number: "3" },
        { id: 7, number: "4" },
      ]);
      await tick();
      expect(column(el)).toEqual(["1", "2", "3", "4"]);
      el.innerHTML = '<b slot="number:7">Three</b>';
      await tick();
      expect(
        lines(el).map((tr) => tr.querySelector(".slotted") !== null),
      ).toEqual([false, false, true, false]);
      expect(column(el)[3]).toBe("4");
    });
  });

  describe("download", () => {
    it("writes the rows that are left, all pages, as a CSV without formulas", async () => {
      const el = table('sort="-cost" search="Find" page-size="1"', [
        {
          number: '=HYPERLINK("x")',
          customer: { name: "Two\nlines" },
          cost: -5,
        },
        { number: "+1", customer: { name: "a, b" }, cost: 0.1 + 0.2 },
        { number: "@me", cost: 1, due: new Date(2027, 0, 31, 14, 5) },
        { number: "-", cost: null, due: "2027-01-31" },
        { number: "Hi;=1+1" },
      ]);
      await tick();
      expect(el.toCSV()).toBe(
        [
          "Number,Customer,Cost,Due",
          "'@me,,1,2027-01-31 14:05",
          '+1,"a, b",0.3,',
          `"'=HYPERLINK(""x"")","Two\nlines",-5,`,
          "'-,,,2027-01-31",
          "Hi;'=1+1,,,",
          "",
        ].join("\r\n"),
      );
      await search(el, "me");
      expect(el.toCSV().split("\r\n")).toHaveLength(3);
    });

    it("saves the clock of each time, also on the days it is changed", () => {
      // Every hour of a year holds the changes of any zone.
      const rows = Array.from({ length: 366 * 24 }, (_, hour) => ({
        at: new Date(Date.UTC(2026, 0, 1, hour)),
      }));
      const el = table("", rows, { columns: [{ id: "at", label: "At" }] });
      const two = (number: number) => String(number).padStart(2, "0");
      const clocks = rows.map(
        ({ at }) =>
          `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())} ${two(at.getHours())}:00`,
      );
      expect(el.toCSV().split("\r\n").slice(1, -1)).toEqual(clocks);
    });

    it("saves it under its name, with the mark Excel needs", async () => {
      const el = table('download="repairs"');
      let link: HTMLAnchorElement | undefined;
      vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
        function (this: HTMLAnchorElement) {
          // eslint-disable-next-line @typescript-eslint/no-this-alias -- the link is never on the page
          link = this;
        },
      );
      await page.getByRole("button", { name: "Download" }).click();
      expect(link?.download).toBe("repairs.csv");
      const csv = decodeURIComponent(link?.href.replace(/^.*?,/, "") ?? "");
      expect(csv).toBe(`\ufeff${el.toCSV()}`);
    });
  });

  describe("states", () => {
    it("says that it is empty, in the host's words or content, without its controls but with its actions", async () => {
      const el = table(
        'search="Find" download="x.csv" empty="No repairs."',
        [],
        { content: '<button slot="actions">New</button>' },
      );
      await tick();
      expect(part(el, ".empty swell-empty").textContent).toBe("No repairs.");
      expect(part(el, ".empty").checkVisibility()).toBe(true);
      expect(part(el, ".search").checkVisibility()).toBe(false);
      expect(part(el, ".download").checkVisibility()).toBe(false);
      expect(el.querySelector("button")?.checkVisibility()).toBe(true);
      el.insertAdjacentHTML("beforeend", '<p slot="empty">Quiet here.</p>');
      expect(el.querySelector("p")?.checkVisibility()).toBe(true);
      expect(part(el, ".empty swell-empty").checkVisibility()).toBe(false);
    });

    it("stands in for its first rows while they load, and keeps the ones it has", async () => {
      const el = table("loading", []);
      await tick();
      expect(parts(el, "swell-skeleton").length).toBeGreaterThan(5);
      expect(part(el, "table").getAttribute("aria-busy")).toBe("true");
      expect(part(el, ".empty").checkVisibility()).toBe(false);
      el.rows = ROWS;
      await tick();
      expect(parts(el, "swell-skeleton")).toHaveLength(0);
      expect(lines(el)).toHaveLength(3);
      el.loading = false;
      await tick();
      expect(part(el, "table").getAttribute("aria-busy")).toBe("false");
    });

    it("takes its words from its attributes", async () => {
      const el = table(
        'download="x" page-size="1" more-label="Noch {count}" count-label="{shown} von {total}" download-label="Laden" filter-label="Auswahl" all-label="Alle"',
      );
      el.filters = [{ label: "Eilig", match: () => false }];
      await expect
        .element(page.getByRole("button", { name: "Noch 1" }))
        .toBeVisible();
      expect(part(el, ".count").textContent).toBe("1 von 3");
      await expect
        .element(page.getByRole("button", { name: "Laden" }))
        .toBeVisible();
      await expect
        .element(page.getByRole("combobox", { name: "Auswahl" }))
        .toHaveTextContent("Alle");
    });
  });

  describe("narrow", () => {
    const NAMES = [
      { id: "name", label: "Name" },
      { id: "item", label: "Item" },
      { id: "actions", label: "" },
    ];

    it("has the same room over and under its order without a search or a picker", async () => {
      const el = table('download="repairs.csv"', MANY, { width: 340 });
      await expect.poll(() => el.matches(":state(narrow)")).toBe(true);
      const bar = getComputedStyle(part(el, ".bar"));
      expect(bar.paddingTop).toBe(bar.paddingBottom);
    });

    it("stays a table while its columns fit, and is cards when they don't", async () => {
      const el = table("", [{ id: 1, name: "Anna", item: "Lamp" }], {
        width: 340,
        columns: NAMES,
      });
      await tick();
      expect(el.matches(":state(narrow)")).toBe(false);
      expect(part(el, "thead").checkVisibility()).toBe(true);
      el.columns = [...NAMES, ...COLUMNS.slice(1, 4)];
      el.rows = [
        { ...ROWS[0], name: "Anna Kowalski", item: "Desk lamp, brass" },
      ];
      await tick();
      expect(el.matches(":state(narrow)")).toBe(true);
      (el.parentElement as HTMLElement).style.width = "900px";
      await expect.poll(() => el.matches(":state(narrow)")).toBe(false);
    });

    it("keeps the row's buttons in sight where the columns go on past the edge of a wider one", async () => {
      const texts = Array.from({ length: 6 }, (_, index) => ({
        id: `c${index}`,
        label: `Column ${index}`,
        value: () => "Twelve letters",
      }));
      const el = table("", ROWS, {
        width: 600,
        columns: [...texts, { id: "actions", label: "" }],
        content: '<button slot="actions:a">Edit</button>',
      });
      await tick();
      expect(el.matches(":state(narrow)")).toBe(false);
      const scroll = part(el, ".scroll");
      expect(scroll.scrollWidth).toBeGreaterThan(scroll.clientWidth);
      const right = (element: Element) => element.getBoundingClientRect().right;
      expect(right(el.querySelector("button") as Element)).toBeLessThan(
        right(el),
      );
      // The columns fade under them until the last one is in sight.
      const cell = part(el, "tbody td:last-child");
      const fade = () => getComputedStyle(cell, "::before").maskImage;
      expect(fade()).toContain("gradient");
      scroll.scrollLeft = scroll.scrollWidth;
      await expect.poll(fade).toBe("none");
    });

    it("breaks names of a few words over two lines rather than hide a column", async () => {
      const el = table(
        "",
        [{ id: 1, name: "Anna Maria Kowalski", item: "Desk lamp of brass" }],
        { width: 900, columns: NAMES },
      );
      await tick();
      const height = () =>
        lines(el)[0]?.querySelector(".value .text")?.getBoundingClientRect()
          .height ?? 0;
      const line = height();
      (el.parentElement as HTMLElement).style.width = "335px";
      await expect.poll(height).toBe(line * 2);
      expect(el.matches(":state(narrow)")).toBe(false);
    });

    it("draws each record as a card, and stays a table for screen readers", async () => {
      const el = table("openable", ROWS, { width: 340 });
      await tick();
      expect(part(el, "thead").checkVisibility()).toBe(false);
      const [first, second] = lines(el);
      const cost = first?.children[2] as HTMLElement;
      expect(getComputedStyle(cost, "::before").content).toContain("Cost");
      // An empty value takes no line.
      expect((second?.children[1] as HTMLElement).checkVisibility()).toBe(
        false,
      );
      await expect
        .element(page.getByRole("table", { name: "Repairs" }))
        .toBeVisible();
      expect(page.getByRole("row").elements()).toHaveLength(3);
      await expect
        .element(page.getByRole("rowheader", { name: "R-10" }))
        .toBeVisible();
    });

    it("keeps the picker and the search in one line, over the order and the actions", async () => {
      const el = table('search="Find a repair" download="x.csv"', MANY, {
        width: 520,
        columns: [
          ...COLUMNS,
          ...["b", "c", "d", "e"].map((id) => ({
            id,
            label: "Another long name",
          })),
        ],
      });
      el.filters = [{ label: "Rush", match: () => true }];
      await tick();
      const middles = [
        ".filter",
        ".search",
        ".sort swell-select",
        ".download",
      ].map((selector) => {
        const { top, bottom } = part(el, selector).getBoundingClientRect();
        return Math.round((top + bottom) / 2);
      });
      expect(middles[0]).toBe(middles[1]);
      expect(middles[2]).toBe(middles[3]);
      expect(middles[2]).toBeGreaterThan(middles[0] as number);
    });

    it("has no select for a few records, seen at a glance", async () => {
      const el = table('sort="number"', MANY.slice(1), { width: 340 });
      await tick();
      expect(part(el, ".sort").hidden).toBe(true);
      el.rows = MANY;
      await tick();
      expect(part(el, ".sort").hidden).toBe(false);
    });

    it("sorts by a select and a button that turns the order", async () => {
      const el = table('sort="number"', MANY, { width: 340 });
      const heard = events(el, "sort");
      await tick();
      const select = part<SwellSelect>(el, ".sort swell-select");
      expect(select.value).toBe("number");
      select.value = "cost";
      select.dispatchEvent(new Event("change", { bubbles: true }));
      expect(el.sort).toBe("-cost");
      await page.getByRole("button", { name: "Sort ascending" }).click();
      expect(el.sort).toBe("cost");
      await expect
        .element(page.getByRole("button", { name: "Sort descending" }))
        .toBeVisible();
      expect(heard).toEqual([{ sort: "-cost" }, { sort: "cost" }]);
    });

    it.each([240, 320, 559, 560, 1240])(
      "keeps any text in its box in %ipx",
      async (width) => {
        const text = "m".repeat(90);
        const el = table(
          'openable search="Find a repair" download="x.csv"',
          [{ number: text, customer: { name: text }, cost: 1e21, due: text }],
          { width },
        );
        await tick();
        expect(el.getBoundingClientRect().width).toBe(width);
        expect(el.scrollWidth).toBeLessThanOrEqual(width);
      },
    );

    it("keeps a width of its own where nothing gives it one", async () => {
      const el = table();
      (el.parentElement as HTMLElement).style.cssText =
        "display: flex; flex-direction: column; align-items: center";
      await tick();
      expect(el.offsetWidth).toBeGreaterThanOrEqual(320);
    });
  });

  it.runIf(emulatesForcedColors)(
    "keeps its lines and its frame with forced colors",
    async () => {
      const el = table("openable");
      await tick();
      await inForcedColors(() => {
        const cell = lines(el)[0]?.firstElementChild as HTMLElement;
        expect(getComputedStyle(cell).borderBottomWidth).toBe("1px");
        expect(getComputedStyle(el).borderTopStyle).toBe("solid");
      });
    },
  );

  it.runIf(emulatesForcedColors)(
    "writes the number of a highlighted filter in the text's color with forced colors",
    async () => {
      const el = table();
      el.filters = [{ label: "Rush", match: ({ rush }) => Boolean(rush) }];
      await tick();
      await inForcedColors(async () => {
        await userEvent.click(page.getByRole("combobox", { name: "Filter" }));
        await userEvent.keyboard("{ArrowDown}");
        const option = el.shadowRoot?.activeElement as HTMLElement;
        expect(option.localName).toBe("swell-select-option");
        expect(getComputedStyle(option, "::after").color).toBe(
          getComputedStyle(option).color,
        );
      });
    },
  );
});
