import { upgradeProperty } from "../../runtime/define.ts";
import { SwellShadowElement } from "../../runtime/element.ts";
import { languageOf } from "../../runtime/language.ts";
import styles from "./chart.css?inline";

/** Which value of a record to take: the name of its field, with dots for one inside, such as `customer.name`, or a function of the record. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a host's records have a type of their own
export type ChartField = string | ((row: any) => unknown);

/** What stands where a value is missing. */
export const NONE = "–";

/** A month, a day or a time in ISO form. */
const DATE = /^\d{4}-\d{2}(-\d{2}(T\d{2}:[\d:.]+(Z|[+-]\d{2}:?\d{2})?)?)?$/;

/** The value `field` names in `row`. */
export function read(row: unknown, field: ChartField): unknown {
  if (typeof field === "function") return field(row);
  return field
    .split(".")
    .reduce<unknown>(
      (value, key) => (value as Record<string, unknown> | null)?.[key],
      row,
    );
}

/** The number `field` names in `row`; a decimal written as text counts, and `null` stands for a missing one. */
export function readNumber(row: unknown, field: ChartField): number | null {
  const value = read(row, field);
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

/** The mark of a series: its place among the colors `chart.color.1` to `6`, or the quiet one after them. */
export const seriesKey = (index: number): string =>
  index < 6 ? String(index + 1) : "muted";

/** A new element with a class, and with a text that may be cut, so its `title` holds the whole. */
export function part(
  tag: string,
  className: string,
  text?: string,
): HTMLElement {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) {
    element.textContent = text;
    element.title = text;
  }
  return element;
}

/** What the charts share: the records, the fields to take from them, and how names and numbers are written. It draws once after the changes of one task. */
export abstract class SwellChartElement extends SwellShadowElement {
  static override styles = styles;
  static override observedAttributes = [
    ...SwellShadowElement.observedAttributes,
    "category",
    "value",
    "empty",
    "aria-label",
    "aria-labelledby",
  ];
  /** The properties a host may set before the element is defined. */
  static properties = ["rows", "category", "value", "format"];

  #rows: readonly object[] | null | undefined;
  #format: SwellChartElement["format"];
  #functions = new Map<string, ChartField>();
  #queued = false;

  /** The records, an array of plain objects: each is a point of the chart. Set a new array to draw it anew. */
  get rows(): readonly object[] | null | undefined {
    return this.#rows;
  }

  set rows(rows: readonly object[] | null | undefined) {
    this.#rows = rows;
    this.redraw();
  }

  /** The field with the name of each point, or a function of the record. */
  get category(): ChartField {
    return this.field("category");
  }

  set category(field: ChartField) {
    this.setField("category", field);
  }

  /** The field with the number of each point, or a function of the record. */
  get value(): ChartField {
    return this.field("value");
  }

  set value(field: ChartField) {
    this.setField("value", field);
  }

  /** How numbers are written: a function of the number, or the options of `Intl.NumberFormat`, such as `{ style: "currency", currency: "USD" }`, which also shorten the axis (`$12K`). By default a plain number in the reader's language. */
  get format():
    ((value: number) => string) | Intl.NumberFormatOptions | undefined {
    return this.#format;
  }

  set format(format) {
    this.#format = format;
    this.redraw();
  }

  override connectedCallback(): void {
    for (const name of (this.definition as typeof SwellChartElement).properties)
      upgradeProperty(this, name);
    if (!this.hasAttribute("role")) this.setAttribute("role", "figure");
    super.connectedCallback();
    this.redraw();
  }

  protected override update(name: string): void {
    this.#functions.delete(name);
    this.redraw();
  }

  /** Draws the records as the properties say. */
  protected abstract draw(): void;

  protected redraw(): void {
    if (this.#queued || !this.isConnected) return;
    this.#queued = true;
    queueMicrotask(() => {
      this.#queued = false;
      if (this.isConnected) this.draw();
    });
  }

  /** A field a host names with an attribute, or gives as a function. */
  protected field(name: string): ChartField {
    return this.#functions.get(name) ?? this.getAttribute(name) ?? "";
  }

  protected setField(name: string, field: ChartField | null | undefined): void {
    if (typeof field === "function") {
      this.removeAttribute(name);
      this.#functions.set(name, field);
    } else {
      this.#functions.delete(name);
      if (field) this.setAttribute(name, field);
      else this.removeAttribute(name);
    }
    this.redraw();
  }

  /** A word the element says, from its attribute. */
  protected word(name: string, word: string): string {
    return this.getAttribute(name) ?? word;
  }

  protected find<T extends Element = HTMLElement>(selector: string): T {
    return this.shadowRoot?.querySelector(selector) as T;
  }

  /** The records, whatever the host gave. */
  protected get records(): readonly object[] {
    return Array.isArray(this.#rows)
      ? (this.#rows as (object | null)[]).filter((row) => row !== null)
      : [];
  }

  /** The element's name for screen readers, from its own label or the elements that label it. */
  protected get accessibleName(): string {
    const root = this.getRootNode() as Document | ShadowRoot;
    const ids = this.getAttribute("aria-labelledby")?.split(/\s+/) ?? [];
    const texts = ids.map((id) => root.getElementById(id)?.textContent.trim());
    return texts.filter(Boolean).join(" ") || this.word("aria-label", "");
  }

  /** Writes numbers as `format` says; with the `step` and the `largest` number of an axis, shortened, unless `format` is a function. */
  protected numbers(axis?: {
    step: number;
    largest: number;
  }): (value: number) => string {
    const format = this.#format;
    if (typeof format === "function") return (value) => String(format(value));
    const options: Intl.NumberFormatOptions = { ...format };
    if (axis) {
      // Enough digits for the steps, such as 0.0025
      const digits = Math.max(2, 2 - Math.floor(Math.log10(axis.step)));
      const least = format?.minimumFractionDigits ?? 0;
      options.maximumFractionDigits = Math.min(Math.max(digits, least), 20);
      options.trailingZeroDisplay = "stripIfInteger";
      if (axis.largest >= 10_000) {
        options.notation = "compact";
        options.minimumFractionDigits = 0;
      }
    }
    const intl = new Intl.NumberFormat(languageOf(this), options);
    return (value) => intl.format(value);
  }

  /** Writes a part of the whole, such as 0.62, as a percentage. */
  protected shares(): (value: number) => string {
    const intl = new Intl.NumberFormat(languageOf(this), {
      style: "percent",
      maximumFractionDigits: 1,
    });
    return (value) => intl.format(value);
  }

  /** Writes the names of the points; `short` ones fit an axis. A `Date`, a day such as `2026-12-28`, a month such as `2026-12` and a time in ISO form are written as dates in the reader's language, anything else as it is. */
  protected names(short = false): (row: object) => string {
    const field = this.category;
    const { length } = this.records;
    // An axis longer than a year says the years too
    const year = (inOne: number) =>
      short && length <= inOne ? undefined : "numeric";
    const intl = (options: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat(languageOf(this), { month: "short", ...options });
    const local = intl({ day: "numeric", year: year(366) });
    const days = intl({ day: "numeric", year: year(366), timeZone: "UTC" });
    const months = intl({ year: year(12), timeZone: "UTC" });
    return (row) => {
      const value = read(row, field) as string | number | Date | null;
      if (value === null || value === undefined || value === "") return NONE;
      const text = value instanceof Date ? "" : String(value);
      if (text && !DATE.test(text)) return text;
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return text || NONE;
      const format = { 7: months, 10: days }[text.length] ?? local;
      return format.format(date);
    };
  }

  /** Shows the word for no records, or hides it. */
  protected showEmpty(empty: boolean): void {
    const word = this.find(".empty");
    word.hidden = !empty;
    word.textContent = empty ? this.word("empty", "Nothing to show yet.") : "";
  }
}
