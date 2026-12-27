import { defineElement, upgradeProperty } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import { languageOf } from "../../../runtime/language.ts";
import "../button/button.ts";
import "../empty/empty.ts";
import "../input/input.ts";
import type { SwellInput } from "../input/input.ts";
import "../select/select-option.ts";
import "../select/select.ts";
import type { SwellSelect } from "../select/select.ts";
import "../skeleton/skeleton.ts";
import "../tabs/tab.ts";
import "../tabs/tabs.ts";
import type { SwellTabs } from "../tabs/tabs.ts";
import styles from "./table.css?inline";

/** A record: a plain object of any shape. Its `id` names the slots of its cells; a record without one takes its place in the array, from 0. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the host's own records, which `unknown` would make it cast in every function
export type TableRow = Record<string, any>;

/** A column of a table. */
export interface TableColumn {
  /** Names the column in `sort` and in the slots of its cells, and is the field it shows unless `value` says another. */
  id: string;
  /** Its heading. A column without one, such as one of buttons, doesn't sort and stays out of the CSV. */
  label?: string;
  /** The value of its cells: a field's name, with dots for one inside, such as `customer.name`, or a function of the record. */
  value?: string | ((row: TableRow) => unknown);
  /** What a cell says for its value, such as money or a status in words; the search finds it. An empty value says nothing and isn't asked for. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- as a record
  format?: (value: any, row: TableRow) => string;
  /** What the values are; numbers and `Date`s are known by themselves, a date in a text needs `date`. */
  type?: "text" | "number" | "date";
  /** `false` for a heading that doesn't sort. */
  sortable?: boolean;
}

/** A tab over a table that shows some of its records. */
export interface TableFilter {
  /** The text of the tab. */
  label: string;
  /** Whether a record is one of them. */
  match: (row: TableRow) => boolean;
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
  "all-label": "All",
  "more-label": "Show {count} more",
  "count-label": "{shown} of {total}",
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
  <div class="filters" hidden><swell-tabs appearance="underline"></swell-tabs></div>
  <div class="bar" hidden>
    <swell-input class="search" type="search" hidden>${icon('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>', "start")}<button slot="end" class="clear" type="button" tabindex="0" hidden>${icon('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>')}</button></swell-input>
    <div class="sort" hidden><swell-select></swell-select><swell-button class="turn" type="button" variant="secondary">${icon(ARROW, "start")}</swell-button></div>
    <div class="actions"><swell-button class="download" type="button" variant="secondary" hidden>${icon('<path d="M12 4v12"/><path d="m7 11 5 5 5-5"/><path d="M5 20h14"/>', "start")}<span></span></swell-button><slot name="actions"></slot></div>
  </div>
  <div class="scroll"><table role="table"><thead role="rowgroup"><tr role="row"></tr></thead><tbody role="rowgroup"></tbody></table></div>
  <div class="empty" hidden><slot name="empty"><swell-empty></swell-empty></slot></div>
  <swell-empty class="none" hidden><span></span><swell-button slot="action" class="reset" type="button" variant="secondary" size="small"></swell-button></swell-empty>
  <div class="foot" hidden><span class="count"></span><swell-button class="more" type="button" variant="secondary" size="small"></swell-button></div>
  <span class="said" role="status"></span>`;

/** What takes a press on its own inside a row. */
const CONTROL =
  "a[href], button, input, select, textarea, label, summary, [tabindex], [contenteditable], :disabled";
/** A text longer than this may take two lines, and is cut after them. */
const LONG = 36;
const PAGE = 50;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const isEmpty = (value: unknown) =>
  value === null || value === undefined || value === "" || value !== value;

/** The value of a field of a record, with dots for one inside. */
function read(row: TableRow, field: string): unknown {
  if (field in row) return row[field];
  return field
    .split(".")
    .reduce<unknown>(
      (value, name) => (isEmpty(value) ? undefined : (value as TableRow)[name]),
      row,
    );
}

function toDate(value: unknown): Date | undefined {
  const date = new Date(value as string | number | Date);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

/** A text as the search compares it: without case and accents. */
const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const fill = (words: string, values: Record<string, string>) =>
  words.replace(/\{(\w+)\}/g, (all, name: string) => values[name] ?? all);

/** A field of a CSV. A text that would run as a formula in Excel starts with an apostrophe there. */
function field(text: string): string {
  const safe =
    /^[=+\-@\t\r]/.test(text) && Number.isNaN(Number(text)) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/**
 * A table of records, for a page of them or in a card: it sorts, searches, filters, shows more and saves a CSV by itself.
 * Give it `columns` and `rows` from script. Numbers align to the end; dates and numbers are written in the page's language.
 * Pressing a heading sorts by it, the largest number and the latest date first.
 * Narrower than 560px, each record is a small card: the first column its title, the others with their labels, and a select sorts.
 * For more than text in a cell, add a child with the slot `<column>:<id of the record>`; the search and the CSV still go by the column, so let its `format` say what such a cell shows.
 * Name the table with `aria-label`.
 *
 * @tag swell-table
 * @slot <column>:<id> - What a cell shows in place of its text, such as `<swell-badge slot="status:64f1">Ready</swell-badge>`. A link or a control in it keeps its own press.
 * @slot actions - Buttons after the search, the main one last.
 * @slot empty - What shows while there are no rows, such as a `<swell-empty>` with a button.
 * @attr {string} sort - The `id` of the column the rows are sorted by, with a minus for descending: `-cost`. It follows what the person chooses. Without it, the order of `rows`. Empty values come last either way.
 * @attr {string} search - Shows a search field with this label, such as `Find a repair`; it finds words in what the cells say.
 * @attr {number} page-size - How many rows show at first, and how many each press of the button under them adds; 50 by default.
 * @attr {boolean} openable - Pressing a row fires `open`. The first column is its button for the keyboard and screen readers.
 * @attr {string} download - Shows a button that saves the rows the search and the filter leave, all pages of them, as a CSV of this name, such as `repairs.csv`.
 * @attr {boolean} loading - The rows are on their way: bars stand in for them, or the rows that are there fade.
 * @attr {boolean} plain - Draws no frame, for a table in a `<swell-card>`.
 * @attr {"small" | "medium"} size - How large the text, the rows and the controls are; `medium` by default.
 * @attr {string} empty - What it says while there are no rows; `Nothing here yet.` by default.
 * @attr {string} all-label - The tab before the filters; `All` by default.
 * @attr {string} none-label - What it says when nothing matches; `Nothing matches.` by default.
 * @attr {string} reset-label - The button that then clears the search and the filter; `Show all` by default.
 * @attr {string} more-label - The button for more rows; `Show {count} more` by default.
 * @attr {string} count-label - How many rows show; `{shown} of {total}` by default.
 * @attr {string} clear-label - The name of the button that clears the search; `Clear` by default.
 * @attr {string} download-label - The button that saves the CSV; `Download` by default.
 * @attr {string} sort-label - The name of the select that sorts a narrow table; `Sort by` by default.
 * @attr {string} ascending-label - The name of the button beside it that turns the order to ascending; `Sort ascending` by default.
 * @attr {string} descending-label - The same to descending; `Sort descending` by default.
 * @fires {CustomEvent<{ row: Record<string, any> }>} open - A row was pressed, with its record in `detail.row`; it bubbles. A listener that cancels the click on the row keeps it from firing.
 * @fires {CustomEvent<{ sort: string }>} sort - The person sorted the table, with the new `sort` in `detail.sort`; it bubbles.
 */
export class SwellTable extends SwellShadowElement {
  static override group = "table";
  static override styles = styles;
  static override template = TEMPLATE;
  static override observedAttributes = [
    ...SwellShadowElement.observedAttributes,
    "aria-label",
    "sort",
    "search",
    "page-size",
    "openable",
    "download",
    "loading",
    ...Object.keys(WORDS),
  ];

  #columns: TableColumn[] = [];
  #rows: TableRow[] = [];
  #filters: TableFilter[] = [];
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

  constructor() {
    super();
    const search = this.#search;
    // What the person types reaches the table only: a native input event would leave the shadow root as the table's own.
    for (const control of [search, this.#find("swell-select")])
      control.addEventListener("input", (event) => event.stopPropagation());
    search.addEventListener("input", () => this.#narrow());
    this.#on(".clear", () => {
      search.value = "";
      search.focus();
      this.#narrow();
    });
    this.#find("swell-tabs").addEventListener("change", (event) => {
      const index = Number((event.target as SwellTabs).value) - 1;
      this.#filter = this.#filters[index]?.label;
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
    this.#find("swell-select").addEventListener("change", (event) =>
      this.#sortBy((event.target as SwellSelect).value),
    );
    this.#on(".turn", () => this.#sortBy(this.sort.replace(/^-/, "")));
    this.#find("thead").addEventListener("click", (event) => {
      const by = (event.target as Element).closest<HTMLElement>(".by");
      if (by) this.#sortBy(by.dataset.column ?? "");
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
  get columns(): TableColumn[] {
    return this.#columns;
  }

  set columns(value: TableColumn[] | null | undefined) {
    this.#columns = Array.isArray(value) ? value.filter(Boolean) : [];
    this.#queue();
  }

  /** The records, one per row. Set a new array after a change; the search, the filter, the sort and the focus stay. */
  get rows(): TableRow[] {
    return this.#rows;
  }

  set rows(value: TableRow[] | null | undefined) {
    this.#rows = Array.isArray(value) ? value.filter(Boolean) : [];
    this.#queue();
  }

  /** Tabs over the rows, each with some of them and their number: `{ label, match }`, such as `{ label: "Rush", match: (row) => row.rush }`. The first tab shows all. */
  get filters(): TableFilter[] {
    return this.#filters;
  }

  set filters(value: TableFilter[] | null | undefined) {
    this.#filters = Array.isArray(value) ? value.filter(Boolean) : [];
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
    this.#queue();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this.#saying);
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
    if (!this.#find(".foot").hidden) return;
    const row = this.#body.children[length] as HTMLElement;
    const open = row.querySelector<HTMLElement>(".open");
    if (!open) row.tabIndex = -1;
    this.#focus(open ?? row);
  }

  /** Says the number of rows once the typing pauses. */
  #say() {
    clearTimeout(this.#saying);
    this.#saying = setTimeout(() => {
      const none = !this.#find(".none").hidden;
      this.#find(".said").textContent = none
        ? this.#word("none-label")
        : this.#find(".count").textContent;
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
    // After every handler of the click, so a framework's on the page can still cancel it.
    setTimeout(() => {
      if (event.defaultPrevented || !this.isConnected) return;
      this.dispatchEvent(
        new CustomEvent("open", { bubbles: true, detail: { row } }),
      );
    });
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
    const numbers = new Intl.NumberFormat(language);
    const dates = new Intl.DateTimeFormat(language, { dateStyle: "medium" });
    // A day without a time is the same day everywhere.
    const days = new Intl.DateTimeFormat(language, {
      dateStyle: "medium",
      timeZone: "UTC",
    });
    return this.#columns.map((column) => {
      const { id, label = "", format } = column;
      const from = column.value ?? id;
      const value = (row: TableRow) =>
        typeof from === "function" ? from(row) : read(row, from);
      let first: unknown;
      if (!column.type)
        for (const row of this.#rows) if (!isEmpty((first = value(row)))) break;
      const type =
        column.type ??
        (typeof first === "number"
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
        if (date) return (DAY.test(String(given)) ? days : dates).format(date);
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
        const at = new Date(number);
        at.setMinutes(at.getMinutes() - at.getTimezoneOffset());
        return at.toISOString().slice(0, 16).replace("T", " ");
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
  #matching(views: View[]): TableRow[] {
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
    const name = this.getAttribute("aria-label");
    if (name) table.setAttribute("aria-label", name);
    else table.removeAttribute("aria-label");
    table.setAttribute("aria-busy", String(this.loading));
    this.#find(".scroll").hidden = !shown && !waiting;
    const shape = JSON.stringify([
      views.map(({ id, sortable, label }) => [id, sortable, !label]),
      this.openable,
      waiting,
    ]);
    if (shape !== this.#shape) {
      this.#shape = shape;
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
    this.#find(".foot").hidden = shown === rows.length;
    this.#find(".count").textContent = fill(this.#word("count-label"), {
      shown: numbers.format(shown),
      total: numbers.format(rows.length),
    });
    this.#find(".more").textContent = fill(this.#word("more-label"), {
      count: numbers.format(Math.min(this.#size, rows.length - shown)),
    });
  }

  #drawFilters(any: boolean) {
    const filters = this.#filters;
    if (!filters.some(({ label }) => label === this.#filter))
      this.#filter = undefined;
    this.#find(".filters").hidden = !any || !filters.length;
    const tabs = this.#find<SwellTabs>("swell-tabs");
    set(tabs, "aria-label", this.getAttribute("aria-label"));
    set(tabs, "size", this.getAttribute("size"));
    while (tabs.children.length > filters.length + 1)
      tabs.lastElementChild?.remove();
    while (tabs.children.length < filters.length + 1)
      tabs.append(document.createElement("swell-tab"));
    const language = languageOf(this);
    [undefined, ...filters].forEach((filter, index) => {
      const tab = tabs.children[index] as HTMLElement;
      const count = filter
        ? this.#rows.filter(filter.match).length
        : this.#rows.length;
      set(tab, "value", String(index));
      set(tab, "label", filter?.label ?? this.#word("all-label"));
      // An empty tab says so when it is opened, and a long number is a short one here.
      set(
        tab,
        "count",
        count
          ? new Intl.NumberFormat(language, {
              notation: count < 10_000 ? "standard" : "compact",
              maximumFractionDigits: 1,
            }).format(count)
          : null,
      );
    });
    const chosen = filters.findIndex(({ label }) => label === this.#filter) + 1;
    if (tabs.value !== String(chosen)) tabs.value = String(chosen);
  }

  #drawBar(any: boolean, views: View[]) {
    const size = this.getAttribute("size");
    const search = this.#search;
    const label = this.getAttribute("search");
    search.hidden = !any || label === null;
    for (const name of ["aria-label", "placeholder"]) set(search, name, label);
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
    sort.hidden = !any || !sortable.length;
    const select = this.#find<SwellSelect>("swell-select");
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
    const bar = this.#find(".bar");
    bar.hidden = search.hidden && sort.hidden && !actions;
    bar.classList.toggle("only-sort", search.hidden && !actions);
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
      tr.className = "bone";
      tr.append(
        ...views.map((_, index) => {
          const cell = document.createElement("td");
          cell.setAttribute("role", "cell");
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
      const id = String(row.id ?? ids.get(row));
      let key = id;
      // Two records of one id are two rows.
      while (lines.has(key)) key += "+";
      const line = this.#lines.get(key) ?? this.#line(views);
      lines.set(key, line);
      this.#records.set(line.tr, row);
      views.forEach(({ id: column }, index) =>
        this.#drawCell(line, index, views, row, `${column}:${id}`, slotted),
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
    cell.classList.toggle("long", view.type === "text" && text.length > LONG);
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
  return cell;
}

defineElement("swell-table", SwellTable);

declare global {
  interface HTMLElementTagNameMap {
    "swell-table": SwellTable;
  }
}
