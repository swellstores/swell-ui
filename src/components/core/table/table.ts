import { announce } from "../../../runtime/announce.ts";
import { accessibleName, fill } from "../../../runtime/content.ts";
import { defineElement, upgradeProperty } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import { languageOf } from "../../../runtime/language.ts";
import { afterClick } from "../../../runtime/press.ts";
import { read } from "../../../runtime/records.ts";
import "../button/button.ts";
import "../empty/empty.ts";
import "../input/input.ts";
import type { SwellInput } from "../input/input.ts";
import "../select/select-option.ts";
import "../select/select.ts";
import type { SwellSelect } from "../select/select.ts";
import "../skeleton/skeleton.ts";
import styles from "./table.css?inline";

/* eslint-disable @typescript-eslint/no-explicit-any -- a function of the host's own record takes its own type, and an interface fits no other index signature */

/** A record: a plain object of any shape. Its `id` names the slots of its cells; a record without one takes its place in the array, from 0. */
export type TableRow = Record<string, any>;

/** A column of a table. */
export interface TableColumn {
  /** Names the column in `sort` and in the slots of its cells, and is the field it shows unless `value` says another. */
  id: string;
  /** Its heading. A column without one, such as one of buttons, doesn't sort and stays out of the CSV. */
  label?: string;
  /** The value of its cells: a field's name, with dots for one inside, such as `customer.name`, or a function of the record. */
  value?: string | ((row: any) => unknown);
  /** What a cell says for its value, such as a status in words: a function of the value and the record, or for a number the options of `Intl.NumberFormat`, such as `{ style: "currency", currency: "USD" }`. The search finds it. An empty value isn't asked for: its cell shows a dash, which the search and the CSV leave out. */
  format?: ((value: any, row: any) => string) | Intl.NumberFormatOptions;
  /** What the values are; numbers and `Date`s are known by themselves, a date in a text, such as `2026-12-28` or a full time, needs `date`. Say `number` of a table that is `loading` before its first rows, so the heading stands where the numbers will. */
  type?: "text" | "number" | "date";
  /** `false` for a heading that doesn't sort. */
  sortable?: boolean;
}

/** A choice of the picker over a table, which shows some of its records. */
export interface TableFilter {
  /** Its name in the picker. */
  label: string;
  /** Whether a record is one of them. */
  match: (row: any) => boolean;
}

/** A column as it is drawn, with what it reads from a record. */
interface View {
  id: string;
  label: string;
  type: "text" | "number" | "date";
  sortable: boolean;
  /** What its cell says. */
  text: (row: TableRow) => string;
  /** What it sorts by, `null` for an empty value. */
  key: (row: TableRow) => string | number | null;
  /** What it saves in a CSV: a number or a date as Excel reads it, a text as its cell says it. */
  saved: (row: TableRow) => string;
}

/** A record's row on the page. */
interface Line {
  tr: HTMLTableRowElement;
  cells: HTMLTableCellElement[];
}

/** The words the table says by itself, by the attribute that gives them in the host's language. */
const WORDS = {
  empty: "Nothing here yet.",
  "filter-label": "Filter",
  "all-label": "All",
  "more-label": "Show {count} more",
  "count-label": "{shown} of {total}",
  "total-label": "",
  "none-label": "Nothing matches.",
  "reset-label": "Show all",
  "clear-label": "Clear",
  "download-label": "Download",
  "sort-label": "Sort by",
  "ascending-label": "Sort ascending",
  "descending-label": "Sort descending",
};

const icon = (paths: string, slot = "") =>
  `<svg ${slot && `slot="${slot}" `}viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ARROW = `<path d="M12 19V5"/><path d="m5 12 7-7 7 7"/>`;
const CHEVRON = `<path d="m9 6 6 6-6 6"/>`;

/** The roles keep a table for screen readers while a narrow one is drawn as cards. */
const TEMPLATE = `
  <div class="ruler"></div>
  <div class="bar" hidden>
    <div class="find"><swell-select class="filter" appearance="outline"></swell-select><swell-input class="search" type="search" appearance="outline" hidden>${icon('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>', "start")}<button slot="end" class="clear" type="button" tabindex="0" hidden>${icon('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>')}</button></swell-input></div>
    <div class="sort" hidden><swell-select></swell-select><swell-button class="turn" type="button" variant="secondary">${icon(ARROW, "start")}</swell-button></div>
    <div class="actions"><swell-button class="download" type="button" variant="secondary" appearance="plain" hidden>${icon('<path d="M12 4v12"/><path d="m7 11 5 5 5-5"/><path d="M5 20h14"/>', "start")}<span></span></swell-button><slot name="actions"></slot></div>
  </div>
  <div class="scroll"><table role="table"><thead role="rowgroup"><tr role="row"></tr></thead><tbody role="rowgroup"></tbody></table></div>
  <div class="empty" hidden><slot name="empty"><swell-empty></swell-empty></slot></div>
  <swell-empty class="none" hidden><span></span><swell-button slot="actions" class="reset" type="button" variant="secondary" size="small"></swell-button></swell-empty>
  <div class="foot" hidden><span class="count"></span><swell-button class="more" type="button" variant="secondary" size="small"></swell-button></div>`;

/** What takes a press on its own inside a row. */
const CONTROL =
  "a[href], button, input, select, textarea, label, summary, [tabindex], [contenteditable], dialog, :disabled";
/** A text longer than this may take two lines, and is cut after them. */
const LONG = 36;
/** One longer than this takes two lines where the columns don't fit otherwise. */
const HALVED = 18;
const PAGE = 50;
/** Under this width, in px, a table whose columns don't fit is a list of cards. */
const CARDS = 560;
/** Fewer cards than this are seen at a glance, so a narrow table offers no order. */
const FEW = 5;
/** A day, or a month. */
const DAY = /^\d{4}-\d{2}(-\d{2})?$/;

const isEmpty = (value: unknown) =>
  value === null ||
  value === undefined ||
  value === "" ||
  ((typeof value === "number" || value instanceof Date) &&
    Number.isNaN(Number(value)));

function toDate(value: unknown): Date | undefined {
  const date = new Date(value as string | number | Date);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

/** A text as the search compares it: without case and accents. */
const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** A field of a CSV. A text that would run as a formula in Excel starts with an apostrophe there, also after a semicolon, where Excel ends the cell in many countries. */
function field(text: string): string {
  const safe = (
    /^[=+\-@\t\r]/.test(text) && Number.isNaN(Number(text)) ? `'${text}` : text
  ).replace(/;(?=[=+\-@\t\r])/g, ";'");
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/**
 * A table of records, for a page of them or in a card: it sorts, searches, filters, shows more and saves a CSV by itself.
 * Give it `columns` and `rows`, arrays of plain objects, from a script. Numbers align to the end; dates and numbers are written in the page's language.
 * Pressing a heading sorts by it, the largest number and the latest date first.
 * Where it is narrower than 560px and its columns don't fit, each record is a small card: the first column its title, the others with their labels, and a select sorts five or more.
 * For more than text in a cell, add a child with the slot `<column>:<id of the record>`; the search and the CSV still go by the column, so let its `format` say what such a cell shows.
 * Name the table with `aria-label` or `aria-labelledby`.
 *
 * @tag swell-table
 * @slot <column>:<id> - What a cell shows in place of its text, such as `<swell-badge slot="status:64f1">Ready</swell-badge>`. A link or a control in it keeps its own press.
 * @slot actions - Buttons after the search, the main one last.
 * @slot empty - What shows while there are no rows, such as a `<swell-empty>` with a button.
 * @attr {string} sort - The `id` of the column the rows are sorted by, with a minus for descending: `-cost`. It follows what the user chooses. Without it, the order of `rows`. Empty values come last either way.
 * @attr {string} search - Shows a search field with this label, such as `Find a repair`, or `Search` where it is empty; it finds words in what the cells say.
 * @attr {number} page-size - How many rows show at first, and how many each press of the button under them adds; 50 by default.
 * @attr {boolean} openable - Pressing a row fires `open`. The first column is its button for the keyboard and screen readers.
 * @attr {string} download - Shows a button that saves the rows the search and the filter leave, all pages of them, as a CSV of this name, such as `repairs.csv`.
 * @attr {boolean} loading - The rows are on their way: bars stand in for them, or the rows that are there fade.
 * @attr {"plain"} appearance - `plain` draws no frame, for a table in a `<swell-card>`; only the attribute sets it.
 * @attr {"small" | "medium"} size - How large the text, the rows and the controls are; `medium` by default.
 * @attr {string} empty - What it says while there are no rows; `Nothing here yet.` by default.
 * @attr {string} filter-label - The name of the picker of the filters for screen readers; `Filter` by default.
 * @attr {string} all-label - Its first choice, all the rows; `All` by default.
 * @attr {string} none-label - What it says when nothing matches; `Nothing matches.` by default.
 * @attr {string} reset-label - The button that then clears the search and the filter; `Show all` by default.
 * @attr {string} more-label - The button for more rows; `Show {count} more` by default.
 * @attr {string} count-label - How many rows show while there are more; `{shown} of {total}` by default.
 * @attr {string} total-label - How many there are once all of them show, such as `{count} repairs`, or `{count} repair | {count} repairs` with the words for one first; without it the table doesn't say.
 * @attr {string} clear-label - The name of the button that clears the search; `Clear` by default.
 * @attr {string} download-label - The button that saves the CSV; `Download` by default.
 * @attr {string} sort-label - The name of the select that sorts a narrow table; `Sort by` by default.
 * @attr {string} ascending-label - The name of the button beside it that turns the order to ascending; `Sort ascending` by default.
 * @attr {string} descending-label - The same to descending; `Sort descending` by default.
 * @attr {string} aria-label - The name of the table for screen readers.
 * @attr {string} aria-labelledby - The id of an element in the page that names the table in place of `aria-label`, such as its heading.
 * @fires {CustomEvent<{ row: any }>} open - The user pressed a row, with its record in `detail.row`; it bubbles. A listener that cancels the click keeps it from firing.
 * @fires {CustomEvent<{ sort: string }>} sort - The user sorted the table, with the new `sort` in `detail.sort`; it bubbles.
 * @csspart heading - The heading of a column.
 * @csspart row - The row of a record.
 * @csspart cell - A cell of a record.
 * @cssstate plain - The table draws no frame.
 * @cssstate narrow - Each record is a card.
 */
export class SwellTable extends SwellShadowElement {
  static override group = "table";
  static override appearance = "table";
  static override appearances = ["plain"];
  static override styles = styles;
  static override template = TEMPLATE;
  static override observedAttributes = [
    ...SwellShadowElement.observedAttributes,
    "aria-label",
    "aria-labelledby",
    "sort",
    "search",
    "page-size",
    "openable",
    "download",
    "loading",
    ...Object.keys(WORDS),
  ];

  #columns: readonly TableColumn[] = [];
  #rows: readonly TableRow[] = [];
  #filters: readonly TableFilter[] = [];
  /** The label of the chosen filter; none for all rows. */
  #filter: string | undefined;
  #pages = 1;
  /** The rows on the page, by the record's id. */
  #lines = new Map<string, Line>();
  #records = new WeakMap<EventTarget, TableRow>();
  /** The columns the head and the rows are built for. */
  #shape = "";
  #queued = false;
  #pressed: { x: number; y: number } | undefined;
  #saying: ReturnType<typeof setTimeout> | undefined;
  #spoken = "";
  #cards = false;
  /** Without it, as in jsdom, it stays a table. */
  #resized =
    typeof ResizeObserver === "undefined"
      ? undefined
      : new ResizeObserver(() => {
          this.#cards = false;
          this.#lay();
        });

  constructor() {
    super();
    const search = this.#search;
    // What the user types reaches the table only: a native input event would leave the shadow root as the table's own.
    for (const control of [search, this.#picker, this.#order])
      control.addEventListener("input", (event) => event.stopPropagation());
    search.addEventListener("input", () => this.#narrow());
    this.#on(".clear", () => {
      search.value = "";
      search.focus();
      this.#narrow();
    });
    this.#picker.addEventListener("change", () => {
      this.#filter = this.#filters[Number(this.#picker.value) - 1]?.label;
      this.#narrow();
    });
    this.#on(".reset", () => {
      search.value = "";
      this.#filter = undefined;
      this.#narrow();
      this.#render();
      // The button is gone with its message.
      this.#focus(search, ".open", ".by");
    });
    this.#on(".more", () => this.#more());
    this.#on(".download", () => this.#save());
    this.#order.addEventListener("change", () =>
      this.#sortBy(this.#order.value),
    );
    this.#on(".turn", () => this.#sortBy(this.sort.replace(/^-/, "")));
    this.#find("thead").addEventListener("click", (event) => {
      const by = (event.target as Element).closest<HTMLElement>(".by");
      if (by) this.#sortBy(by.dataset.column ?? "");
    });
    this.#find(".scroll").addEventListener("scroll", () => this.#lay(), {
      passive: true,
    });
    const body = this.#body;
    body.addEventListener("pointerdown", ({ clientX: x, clientY: y }) => {
      this.#pressed = { x, y };
    });
    body.addEventListener("click", this.#onPress);
    // A cell's content or the actions came or went.
    this.shadowRoot?.addEventListener("slotchange", (event) => {
      const slot = event.target as HTMLSlotElement;
      const cell = slot.closest("td, th");
      if (!cell || cell.classList.contains("slotted") !== hasContent(slot))
        this.#queue();
    });
  }

  /** The columns: `{ id, label, value, format, type, sortable }`, of which only `id` is needed. */
  get columns(): readonly TableColumn[] | null | undefined {
    return this.#columns;
  }

  set columns(value: readonly TableColumn[] | null | undefined) {
    this.#columns = Array.isArray(value) ? value.filter(Boolean) : [];
    this.#queue();
  }

  /** The records, one per row. Set a new array after a change; the search, the filter, the sort and the focus stay. */
  get rows(): readonly TableRow[] | null | undefined {
    return this.#rows;
  }

  set rows(value: readonly TableRow[] | null | undefined) {
    this.#rows = Array.isArray(value) ? value.filter(Boolean) : [];
    this.#queue();
  }

  /** The choices of a picker before the search, each with some of the rows and their number: `{ label, match }`, such as `{ label: "Rush", match: (row) => row.rush }`. The first choice shows all. */
  get filters(): readonly TableFilter[] | null | undefined {
    return this.#filters;
  }

  set filters(value: readonly TableFilter[] | null | undefined) {
    const filters = Array.isArray(value)
      ? (value.filter(Boolean) as TableFilter[])
      : [];
    const at = this.#filters.findIndex(({ label }) => label === this.#filter);
    // The chosen one may have only a new label, such as `Late (3)` after `Late (4)`.
    if (
      filters.length === this.#filters.length &&
      !filters.some(({ label }) => label === this.#filter)
    )
      this.#filter = filters[at]?.label;
    this.#filters = filters;
    this.#queue();
  }

  get sort(): string {
    return this.getAttribute("sort") ?? "";
  }

  set sort(value: string) {
    this.setAttribute("sort", value);
  }

  get openable(): boolean {
    return this.hasAttribute("openable");
  }

  set openable(value: boolean) {
    this.toggleAttribute("openable", Boolean(value));
  }

  get loading(): boolean {
    return this.hasAttribute("loading");
  }

  set loading(value: boolean) {
    this.toggleAttribute("loading", Boolean(value));
  }

  /** The rows the search and the filter leave, all pages of them in the table's order, as the text of a CSV, without the byte-order mark the download starts with. */
  toCSV(): string {
    const views = this.#views().filter(({ label }) => label);
    return [
      views.map(({ label }) => label),
      ...this.#matching(views).map((row) =>
        views.map((view) => view.saved(row)),
      ),
    ]
      .map((line) => `${line.map(field).join(",")}\r\n`)
      .join("");
  }

  override connectedCallback(): void {
    for (const name of [
      "columns",
      "rows",
      "filters",
      "sort",
      "openable",
      "loading",
    ])
      upgradeProperty(this, name);
    super.connectedCallback();
    // The ruler has no height, which the cards change: an observer that changes what it observes reports an error.
    this.#resized?.observe(this.#find(".ruler"));
    this.#queue();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#resized?.disconnect();
    clearTimeout(this.#saying);
  }

  protected override extraStates(): string[] {
    return this.#cards ? ["narrow"] : [];
  }

  /** Draws cards where the columns don't fit a narrow table. They stay until the width or the columns change, so a filter with fewer rows doesn't turn them back. */
  #lay() {
    if (!this.#resized || !this.clientWidth) return;
    if (!this.#cards) {
      this.updateStates();
      const scroll = this.#find(".scroll");
      const { scrollWidth, clientWidth, scrollLeft } = scroll;
      const hidden = scrollWidth - clientWidth;
      this.#cards = this.clientWidth < CARDS && hidden > 0;
      // Columns are out of sight at the end of the table.
      scroll.classList.toggle(
        "beyond",
        !this.#cards && hidden - Math.abs(scrollLeft) > 1,
      );
    }
    this.updateStates();
  }

  protected override update(name: string): void {
    if (name === "page-size") this.#pages = 1;
    this.#queue();
  }

  #find<T extends HTMLElement>(selector: string): T {
    return this.shadowRoot?.querySelector(selector) as T;
  }

  #on(selector: string, press: () => void) {
    this.#find(selector).addEventListener("click", press);
  }

  get #body(): HTMLElement {
    return this.#find("tbody");
  }

  get #search(): SwellInput {
    return this.#find(".search");
  }

  /** The select of the filters. */
  get #picker(): SwellSelect {
    return this.#find(".filter");
  }

  /** The select that sorts a narrow table. */
  get #order(): SwellSelect {
    return this.#find(".sort swell-select");
  }

  get #size(): number {
    return Math.max(0, Number(this.getAttribute("page-size"))) || PAGE;
  }

  #word(name: keyof typeof WORDS): string {
    return this.getAttribute(name) ?? WORDS[name];
  }

  /** Focuses the first of these that takes the focus. */
  #focus(...targets: (HTMLElement | string)[]) {
    for (const target of targets) {
      const element = typeof target === "string" ? this.#find(target) : target;
      element?.focus({ preventScroll: true });
      if (element?.matches(":focus-within")) return;
    }
  }

  /** The search or the filter changed: the first page again, and screen readers hear how many rows are left. */
  #narrow() {
    this.#pages = 1;
    this.#queue();
    this.#say();
  }

  #more() {
    const { length } = this.#body.children;
    this.#pages += 1;
    this.#render();
    this.#say();
    // After the last page the button is gone, so the focus goes on to the first new row.
    if (!this.#find(".more").hidden) return;
    const row = this.#body.children[length] as HTMLElement;
    const open = row.querySelector<HTMLElement>(".open");
    if (!open) row.tabIndex = -1;
    this.#focus(open ?? row);
  }

  /** The words of `total-label` for a number of rows: those before the ` | ` for one, those after it for more. */
  #totalFor(count: number): string {
    const [one = "", more = one] = this.#word("total-label").split(" | ");
    const single =
      new Intl.PluralRules(languageOf(this)).select(count) === "one";
    return single ? one : more;
  }

  /** Says the number of rows once the typing pauses. */
  #say() {
    clearTimeout(this.#saying);
    this.#saying = setTimeout(() => {
      const none = !this.#find(".none").hidden;
      announce(
        this.shadowRoot as ShadowRoot,
        none ? this.#word("none-label") : this.#spoken,
        "status",
      );
    }, 500);
  }

  /** Sorts by a column, or turns its order when the rows are sorted by it already. */
  #sortBy(id: string) {
    const view = this.#views().find((each) => each.id === id);
    if (!view) return;
    const descending =
      this.sort === id || (this.sort !== `-${id}` && view.type !== "text");
    this.sort = `${descending ? "-" : ""}${id}`;
    this.#render();
    this.dispatchEvent(
      new CustomEvent("sort", { bubbles: true, detail: { sort: this.sort } }),
    );
  }

  /** A press on a row opens it, unless a control in it took the press or the pointer was selecting text. */
  #onPress = (event: MouseEvent) => {
    if (!this.openable) return;
    const path = event.composedPath();
    const at = path.findIndex((node) => this.#records.has(node));
    const row = this.#records.get(path[at] as EventTarget);
    const control = path
      .slice(0, at)
      .find((node) => node instanceof Element && node.matches(CONTROL));
    if (!row || (control && !(control as Element).matches(".open"))) return;
    const from = this.#pressed;
    // `detail` is 0 for a press of a key, which has no place.
    if (
      event.detail &&
      from &&
      Math.hypot(event.clientX - from.x, event.clientY - from.y) > 6
    )
      return;
    afterClick(event, () =>
      this.dispatchEvent(
        new CustomEvent("open", { bubbles: true, detail: { row } }),
      ),
    );
  };

  /** Saves the CSV from a data URL, which works in a frame without an origin of its own. */
  #save() {
    const name = this.getAttribute("download") || "table";
    // Excel reads names like José right only in a file that starts with the byte-order mark; half of a character can't be encoded.
    const text = `\ufeff${this.toCSV()}`.replace(/\p{Cs}/gu, "\ufffd");
    const link = document.createElement("a");
    link.href = `data:text/csv;charset=utf-8,${encodeURIComponent(text)}`;
    link.download = /\.csv$/i.test(name) ? name : `${name}.csv`;
    link.click();
  }

  #views(): View[] {
    const language = languageOf(this);
    const dates = new Intl.DateTimeFormat(language, { dateStyle: "medium" });
    // A day without a time, or a month, is the same one everywhere.
    const days = new Intl.DateTimeFormat(language, {
      dateStyle: "medium",
      timeZone: "UTC",
    });
    const months = new Intl.DateTimeFormat(language, {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
    return this.#columns.map((column) => {
      const { id, label = "" } = column;
      const format =
        typeof column.format === "function" ? column.format : undefined;
      const options = format ? undefined : (column.format ?? undefined);
      const numbers = new Intl.NumberFormat(
        language,
        options as Intl.NumberFormatOptions,
      );
      const value = (row: TableRow) => read(row, column.value ?? id);
      let first: unknown;
      if (!column.type)
        for (const row of this.#rows) if (!isEmpty((first = value(row)))) break;
      const type =
        column.type ??
        (options || typeof first === "number"
          ? "number"
          : first instanceof Date
            ? "date"
            : "text");
      const text = (row: TableRow) => {
        const given = value(row);
        if (isEmpty(given)) return "";
        if (format) return String(format(given, row) ?? "");
        if (type === "number" && Number.isFinite(Number(given)))
          return numbers.format(Number(given));
        const date = type === "date" ? toDate(given) : undefined;
        if (date) {
          const day = DAY.exec(String(given));
          return (day ? (day[1] ? days : months) : dates).format(date);
        }
        return Array.isArray(given) ? given.join(", ") : String(given);
      };
      const key = (row: TableRow) => {
        if (type === "text") return text(row) || null;
        const given = value(row);
        const number = isEmpty(given)
          ? NaN
          : type === "number"
            ? Number(given)
            : toDate(given)?.getTime();
        return number === undefined || Number.isNaN(number) ? null : number;
      };
      const saved = (row: TableRow) => {
        const number = key(row);
        if (typeof number !== "number") return text(row);
        // As many digits as Excel keeps, so 0.1 + 0.2 is 0.3.
        if (type === "number") return String(Number(number.toPrecision(15)));
        const given = String(value(row));
        if (DAY.test(given)) return given;
        // The clock of that moment as if it stood in UTC, which ISO writes.
        const ahead = new Date(number).getTimezoneOffset() * 60_000;
        return new Date(number - ahead)
          .toISOString()
          .slice(0, 16)
          .replace("T", " ");
      };
      return {
        id,
        label,
        type,
        sortable: Boolean(label) && column.sortable !== false,
        text,
        key,
        saved,
      };
    });
  }

  /** The records the search and the filter leave, sorted. */
  #matching(views: View[]): readonly TableRow[] {
    const match = this.#filters.find(
      ({ label }) => label === this.#filter,
    )?.match;
    const words = this.hasAttribute("search")
      ? plain(this.#search.value).split(/\s+/).filter(Boolean)
      : [];
    const rows = this.#rows.filter((row) => {
      if (match && !match(row)) return false;
      if (!words.length) return true;
      const said = plain(views.map(({ text }) => text(row)).join("\n"));
      return words.every((word) => said.includes(word));
    });
    const by = this.#sorted(views);
    if (!by) return rows;
    const texts = new Intl.Collator(languageOf(this), { numeric: true });
    const way = this.sort.startsWith("-") ? -1 : 1;
    return rows
      .map((row) => ({ row, key: by.key(row) }))
      .sort(({ key: a }, { key: b }) => {
        if (a === null || b === null)
          return Number(a === null) - Number(b === null);
        return typeof a === "number" && typeof b === "number"
          ? way * (a - b)
          : way * texts.compare(String(a), String(b));
      })
      .map(({ row }) => row);
  }

  /** The column the rows are sorted by. */
  #sorted(views: View[]): View | undefined {
    const id = this.sort.replace(/^-/, "");
    return views.find((view) => view.sortable && view.id === id);
  }

  /** Draws once for all the changes a script makes together. */
  #queue() {
    if (this.#queued) return;
    this.#queued = true;
    queueMicrotask(() => {
      if (this.#queued && this.isConnected) this.#render();
      this.#queued = false;
    });
  }

  #render() {
    this.#queued = false;
    const views = this.#views();
    const rows = this.#matching(views);
    const shown = Math.min(rows.length, this.#pages * this.#size);
    const waiting = this.loading && !this.#rows.length;
    // The controls stay in place while the first rows load.
    const any = this.#rows.length > 0 || waiting;
    this.#drawFilters(any);
    this.#drawBar(any, views);
    const table = this.#find("table");
    set(table, "aria-label", accessibleName(this) || null);
    table.setAttribute("aria-busy", String(this.loading));
    this.#find(".scroll").hidden = !shown && !waiting;
    const shape = JSON.stringify([
      views.map(({ id, sortable, label }) => [id, sortable, !label]),
      this.openable,
      waiting,
    ]);
    if (shape !== this.#shape) {
      this.#shape = shape;
      this.#cards = false;
      this.#lines.clear();
      this.#body.replaceChildren(...(waiting ? this.#bones(views) : []));
      this.#find("thead tr").replaceChildren(...views.map(headCell));
    }
    this.#drawHead(views);
    if (!waiting) this.#drawRows(rows.slice(0, shown), views);

    this.#find(".empty").hidden = any;
    this.#find(".empty swell-empty").textContent = this.#word("empty");
    this.#find(".none").hidden = !any || waiting || rows.length > 0;
    this.#find(".none span").textContent = this.#word("none-label");
    this.#find(".reset").textContent = this.#word("reset-label");

    const numbers = new Intl.NumberFormat(languageOf(this));
    const rest = rows.length - shown;
    const total = numbers.format(rows.length);
    const counts = this.hasAttribute("total-label");
    this.#find(".foot").hidden = !shown || !(rest || counts);
    const some = fill(this.#word("count-label"), {
      shown: numbers.format(shown),
      total,
    });
    const all = fill(this.#totalFor(rows.length), { count: total });
    this.#find(".count").textContent = rest ? some : all;
    // Who can't see the rows hears how many are left after a search.
    this.#spoken = rest || !counts ? some : all;
    this.#find(".more").hidden = !rest;
    this.#find(".more").textContent = fill(this.#word("more-label"), {
      count: numbers.format(Math.min(this.#size, rest)),
    });
    this.#lay();
  }

  #drawFilters(any: boolean) {
    const filters = this.#filters;
    if (!filters.some(({ label }) => label === this.#filter))
      this.#filter = undefined;
    const picker = this.#picker;
    picker.hidden = !any || !filters.length;
    set(picker, "size", this.getAttribute("size"));
    set(picker, "aria-label", this.#word("filter-label"));
    while (picker.children.length > filters.length + 1)
      picker.lastElementChild?.remove();
    while (picker.children.length < filters.length + 1)
      picker.append(document.createElement("swell-select-option"));
    const numbers = new Intl.NumberFormat(languageOf(this));
    [undefined, ...filters].forEach((filter, index) => {
      const option = picker.children[index] as HTMLElement;
      const rows = filter ? this.#rows.filter(filter.match) : this.#rows;
      set(option, "value", String(index));
      write(option, filter?.label ?? this.#word("all-label"));
      set(option, "data-count", numbers.format(rows.length));
    });
    const chosen = String(
      filters.findIndex(({ label }) => label === this.#filter) + 1,
    );
    if (picker.value !== chosen) picker.value = chosen;
  }

  #drawBar(any: boolean, views: View[]) {
    const size = this.getAttribute("size");
    const search = this.#search;
    const label = this.getAttribute("search");
    search.hidden = !any || label === null;
    for (const name of ["aria-label", "placeholder"])
      set(search, name, label || "Search");
    set(search, "size", size);
    const clear = this.#find(".clear");
    clear.hidden = !search.value;
    clear.setAttribute("aria-label", this.#word("clear-label"));

    const download = this.#find(".download");
    download.hidden = !any || !this.hasAttribute("download");
    set(download, "size", size);
    set(download, "aria-label", this.#word("download-label"));
    (download.lastElementChild as HTMLElement).textContent =
      this.#word("download-label");

    const sortable = views.filter((view) => view.sortable);
    const sort = this.#find(".sort");
    sort.hidden = !sortable.length || this.#rows.length < FEW;
    const select = this.#order;
    set(select, "size", size);
    set(select, "aria-label", this.#word("sort-label"));
    set(select, "placeholder", this.#word("sort-label"));
    const options = JSON.stringify(
      sortable.map(({ id, label }) => [id, label]),
    );
    if (select.dataset.options !== options) {
      select.dataset.options = options;
      select.replaceChildren(
        ...sortable.map(({ id, label }) => {
          const option = document.createElement("swell-select-option");
          option.setAttribute("value", id);
          option.textContent = label;
          return option;
        }),
      );
    }
    const sorted = this.#sorted(views);
    if (select.value !== (sorted?.id ?? "")) select.value = sorted?.id ?? "";
    const turn = this.#find(".turn");
    turn.hidden = !sorted;
    const descending = this.sort.startsWith("-");
    turn.classList.toggle("descending", descending);
    set(turn, "size", size);
    set(
      turn,
      "aria-label",
      this.#word(descending ? "ascending-label" : "descending-label"),
    );

    const actions =
      !download.hidden ||
      hasContent(this.#find<HTMLSlotElement>('slot[name="actions"]'));
    this.#find(".actions").hidden = !actions;
    const find = this.#find(".find");
    find.hidden = search.hidden && this.#picker.hidden;
    const bar = this.#find(".bar");
    bar.hidden = find.hidden && sort.hidden && !actions;
    bar.classList.toggle("only-sort", find.hidden && !actions);
  }

  #drawHead(views: View[]) {
    const sorted = this.#sorted(views);
    views.forEach((view, index) => {
      const cell = this.#find("thead tr").children[index] as HTMLElement;
      cell.className = view.type;
      write(cell.querySelector("span") ?? cell, view.label);
      set(
        cell,
        "aria-sort",
        view === sorted
          ? this.sort.startsWith("-")
            ? "descending"
            : "ascending"
          : null,
      );
    });
  }

  /** Bars in place of the first rows. */
  #bones(views: View[]): HTMLElement[] {
    return [0, 1, 2, 3, 4].map((row) => {
      const tr = document.createElement("tr");
      tr.setAttribute("role", "row");
      tr.setAttribute("part", "row");
      tr.className = "bone";
      tr.append(
        ...views.map(({ label, type }, index) => {
          const cell = document.createElement("td");
          cell.setAttribute("role", "cell");
          cell.setAttribute("part", "cell");
          if (!label) return cell;
          cell.className = type;
          cell.dataset.label = label;
          const bar = document.createElement("swell-skeleton");
          bar.style.width = `${45 + ((row * 17 + index * 29) % 40)}%`;
          cell.append(bar);
          return cell;
        }),
      );
      return tr;
    });
  }

  /** Keeps the row of each record that stays, so the focus and what a cell holds stay with it. */
  #drawRows(rows: TableRow[], views: View[]) {
    const body = this.#body;
    const focused = (
      this.shadowRoot?.activeElement as HTMLElement | null
    )?.closest("tbody tr");
    const place = focused ? [...body.children].indexOf(focused) : -1;
    const slotted = new Set([...this.children].map(({ slot }) => slot));
    const ids = new Map(this.#rows.map((row, index) => [row, index]));
    const lines = new Map<string, Line>();
    for (const row of rows) {
      let key = String(row.id ?? ids.get(row));
      // Two records of one id are two rows, and the first has what is slotted for it.
      while (lines.has(key)) key += "+";
      const line = this.#lines.get(key) ?? this.#line(views);
      lines.set(key, line);
      this.#records.set(line.tr, row);
      views.forEach(({ id: column }, index) =>
        this.#drawCell(line, index, views, row, `${column}:${key}`, slotted),
      );
    }
    for (const [key, { tr }] of this.#lines) if (!lines.has(key)) tr.remove();
    this.#lines = lines;
    let next = body.firstElementChild;
    for (const { tr } of lines.values())
      if (tr === next) next = next.nextElementSibling;
      else body.insertBefore(tr, next);
    if (!focused || this.shadowRoot?.activeElement) return;
    // The focused row moved, or it is gone and the one in its place takes the focus.
    const at = focused.isConnected
      ? focused
      : body.children[Math.min(place, body.children.length - 1)];
    at?.querySelector<HTMLElement>(".open")?.focus({ preventScroll: true });
  }

  #line(views: View[]): Line {
    const tr = document.createElement("tr");
    tr.setAttribute("role", "row");
    tr.setAttribute("part", "row");
    const cells = views.map((_, index) => {
      const cell = bodyCell(index);
      const opens = index === 0 && this.openable;
      cell.innerHTML = `<div class="value">${
        opens
          ? `<button class="open" type="button" tabindex="0"><span class="text"></span></button><slot></slot>`
          : `<slot><span class="text"></span></slot>`
      }</div>${opens ? `<span class="go">${icon(CHEVRON)}</span>` : ""}`;
      return cell;
    });
    tr.append(...cells);
    return { tr, cells };
  }

  #drawCell(
    { cells }: Line,
    index: number,
    views: View[],
    row: TableRow,
    name: string,
    slotted: Set<string>,
  ) {
    const cell = cells[index] as HTMLElement;
    const view = views[index] as View;
    const text = view.text(row);
    const rich = slotted.has(name);
    const slot = cell.querySelector("slot") as HTMLSlotElement;
    if (slot.name !== name) slot.name = name;
    cell.className = view.type;
    const { length } = view.type === "text" ? text : "";
    cell.classList.toggle("long", length > LONG);
    cell.classList.toggle("halved", length > HALVED && length <= LONG);
    cell.style.setProperty("--_swell-table-half", `${length / 2 + 2}ch`);
    cell.classList.toggle("slotted", rich);
    cell.classList.toggle("blank", !text && !rich);
    set(cell, "data-label", view.label || null);
    const open = cell.querySelector(".open");
    // Beside its own content the button only names the row; without a text, the first cell that has one does.
    write(cell.querySelector(".text") as Element, open && rich ? "" : text);
    set(cell, "title", !rich && text.length > LONG ? text : null);
    if (open)
      set(
        open,
        "aria-label",
        rich || !text
          ? text || views.map((each) => each.text(row)).find(Boolean) || name
          : null,
      );
  }
}

const hasContent = (slot: HTMLSlotElement) =>
  slot.assignedElements().length > 0;

/** Sets an attribute, or removes it for `null`, when it changes. */
function set(element: Element, name: string, value: string | null) {
  if (element.getAttribute(name) === value) return;
  if (value === null) element.removeAttribute(name);
  else element.setAttribute(name, value);
}

/** Writes a text when it changes, so a selection in it stays. */
function write(element: Element, text: string) {
  if (element.textContent !== text) element.textContent = text;
}

/** A heading; an empty one is a plain cell, as it heads nothing. */
function headCell({ id, label, sortable }: View): HTMLElement {
  const cell = document.createElement(label ? "th" : "td");
  cell.setAttribute("role", label ? "columnheader" : "cell");
  cell.setAttribute("part", "heading");
  if (!sortable) return cell;
  const by = document.createElement("button");
  by.type = "button";
  by.className = "by";
  by.tabIndex = 0;
  by.dataset.column = id;
  by.innerHTML = `<span></span>${icon(ARROW)}`;
  cell.append(by);
  return cell;
}

/** A cell of a record; the first one names its row. */
function bodyCell(index: number): HTMLTableCellElement {
  const cell = document.createElement(index ? "td" : "th");
  cell.setAttribute("role", index ? "cell" : "rowheader");
  cell.setAttribute("part", "cell");
  return cell;
}

defineElement("swell-table", SwellTable);

declare global {
  interface HTMLElementTagNameMap {
    "swell-table": SwellTable;
  }
}
