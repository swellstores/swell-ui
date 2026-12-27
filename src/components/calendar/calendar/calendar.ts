import { defineElement, upgradeProperty } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import { languageOf } from "../../../runtime/language.ts";
import { follow, place } from "../../../runtime/popup.ts";
import "../../core/button/button.ts";
import "../../core/text/text.ts";
import {
  addDays,
  addMonths,
  firstWeekday,
  lastDay,
  momentOf,
  weeksOf,
  type Moment,
} from "../days.ts";
import { layOut, type Piece, type Span } from "../lanes.ts";
import styles from "./calendar.css?inline";

/* eslint-disable @typescript-eslint/no-explicit-any -- a host's own interface fits no index signature but `any`, nor a function of it another parameter */

/** A record of the host's, shown as it is; its fields are the host's own. */
type Item = Record<string, any>;
type Get = (item: any) => unknown;

/** Which value of an item to take: a field's name, with dots for one inside, or a function of the item. */
type Field = string | Get;

const FIELDS = ["from", "to", "item-label", "item-type"] as const;
type FieldName = (typeof FIELDS)[number];

/** The words the calendar says by itself, in English; each is an attribute. */
const WORDS = {
  "previous-label": "Previous month",
  "next-label": "Next month",
  "today-label": "Today",
  "more-label": "{count} more",
  "add-label": "Add on {day}",
  "all-label": "Show all days",
  empty: "Nothing here.",
};
type Word = keyof typeof WORDS;

const TYPES = ["success", "warning", "danger", "neutral"];

/** Under this width, in px, the calendar is a small month with a list under it. */
const NARROW = 640;
/** What a narrow one needs beyond that to be wide again: a scrollbar's width, or the two would take turns where only one makes the page scroll. */
const SCROLLBAR = 20;
/** How many items a day shows; one more takes the line that would say "1 more". */
const MOST = 3;

const icon = (path: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
const PLUS = icon("M5 12h14M12 5v14");

const step = (name: string, path: string) =>
  `<swell-button class="${name}" type="button" size="xsmall" variant="secondary" appearance="plain">${icon(path)}</swell-button>`;

/** The list of a day comes first, so an item's slot shows there while it is open: of slots of one name, the first takes the content. */
const TEMPLATE = `
  <div class="head">
    <swell-text class="title" type="subheading" level="2"><span aria-live="polite"></span></swell-text>
    ${step("previous", "m15 18-6-6 6-6")}${step("next", "m9 18 6-6-6-6")}
    <swell-button class="now" type="button" size="xsmall" variant="secondary" appearance="outline"></swell-button>
  </div>
  <div class="panel" role="dialog" popover="auto" tabindex="-1"></div>
  <div class="grid" role="grid"></div>
  <div class="list" tabindex="-1"></div>`;

/** An item as the calendar reads it. */
interface Entry extends Span {
  /** Its place in `items`. */
  index: number;
  /** Its `id`, or its place, by which its slot is named. */
  id: string;
  from: Moment;
  to: Moment | null;
  label: string;
  type: string;
}

function make<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  className: string,
  ...children: (Node | string)[]
): HTMLElementTagNameMap[Tag] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.append(...children);
  return element;
}

/** The dates and numbers of a language, on the Gregorian calendar the months are of. A moment is held as if in UTC. */
function formatsOf(language: string | undefined) {
  const form = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(language, {
      calendar: "gregory",
      timeZone: "UTC",
      ...options,
    });
  const hour = form({ hour: "numeric" });
  const time = form({ hour: "numeric", minute: "2-digit" });
  return {
    month: form({ month: "long", year: "numeric" }),
    day: form({ weekday: "long", month: "long", day: "numeric" }),
    date: form({ month: "short", day: "numeric" }),
    weekday: form({ weekday: "short" }),
    weekdayName: form({ weekday: "long" }),
    time,
    moment: form({
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }),
    number: new Intl.NumberFormat(language, { useGrouping: false }),
    /** "6 PM" and "6:30 PM"; a clock of 24 hours keeps its minutes. */
    short: (at: number) =>
      (hour.resolvedOptions().hour12 && at % 3_600_000 === 0
        ? hour
        : time
      ).format(at),
    /** As a heading starts: many languages write a month and a weekday small. */
    capital: (text: string) =>
      text.charAt(0).toLocaleUpperCase(language) + text.slice(1),
  };
}
type Formats = ReturnType<typeof formatsOf>;

/** A field's value as text; an object or nothing is none. */
const textOf = (value: unknown): string =>
  typeof value === "string" || typeof value === "number"
    ? String(value).trim()
    : "";

const at = (day: string) => Date.parse(`${day}T00:00Z`);

/** When an item is, in full: its hours, or its days when it lasts several; nothing for one whole day. */
function whenOf({ first, last, from, to }: Entry, formats: Formats): string {
  if (first !== last)
    return from.time !== null && to?.time != null
      ? formats.moment.formatRange(from.time, to.time)
      : formats.date.formatRange(at(first), at(last));
  if (from.time === null) return "";
  if (to?.time == null || to.time <= from.time)
    return formats.time.format(from.time);
  return to.day === from.day
    ? formats.time.formatRange(from.time, to.time)
    : `${formats.time.format(from.time)} – ${formats.time.format(to.time)}`;
}

const nameOf = (entry: Entry, formats: Formats) =>
  [whenOf(entry, formats), entry.label].filter(Boolean).join(" ");

/**
 * A month of items on their days, like a wall calendar: bookings, classes, rentals, deadlines. An item that lasts several days runs across them as a bar, on into the next week; one with a time shows it.
 * A day shows three items, or four when that is all, then "2 more", which opens the day's list. Under 640px of its own width the calendar is a small month with a dot for each item, up to three, above a list of the days that have something; a press on a day lists that day alone. Under 900px a day shows labels without their times, which their tooltips keep.
 * The arrow keys move between the days, Home and End to the ends of the week, PageUp and PageDown between the months; Tab goes on to what the day holds.
 * Name it with `aria-label`, such as `Bookings`. Set `items` from script; to load only what shows, ask for the records of `first` to `last`, at the start and on `change`.
 *
 * @tag swell-calendar
 * @slot item:id - What an item shows in place of its label, such as its label and a badge: `item:` and the item's `id`, or its place in `items` when it has none. Its time stays beside it. A day has room for a line and cuts off its end, so a badge goes first, extra small. In the weeks after its first one the item shows its label.
 * @attr {string} month - The month shown, such as `2026-12`; today's by default. It follows the person.
 * @attr {string} from - The field with the day an item starts, such as `2026-12-28`, or its full time, such as `2026-12-28T18:00:00Z`; `from` by default. An item without one isn't shown.
 * @attr {string} to - The field with an item's last day, or the time it ends; `to` by default. Without one the item is on one day.
 * @attr {string} item-label - The field with an item's text; `label` by default.
 * @attr {string} item-type - The field with an item's color: `success`, `warning`, `danger` or `neutral`; any other value is the accent. Color alone doesn't reach everyone: let the label or the slot say it too.
 * @attr {string} time-zone - The zone whose days and clock the full times are shown in, such as `America/Los_Angeles`; the reader's by default.
 * @attr {number} first-day - The day a week starts on, 0 for Sunday to 6 for Saturday; the reader's own by default.
 * @attr {boolean} openable - A press on an item fires `open`.
 * @attr {boolean} addable - A press on a day, or its +, fires `add`.
 * @attr {boolean} plain - Without its own frame, for a calendar inside a card.
 * @attr {string} previous-label - The name of the button to the month before; `Previous month` by default.
 * @attr {string} next-label - The name of the button to the month after; `Next month` by default.
 * @attr {string} today-label - The button to today's month; `Today` by default.
 * @attr {string} more-label - The button to the items a day has no room for; `{count} more` by default.
 * @attr {string} add-label - The name of a day's +; `Add on {day}` by default.
 * @attr {string} all-label - The button back from one day to the whole month's list; `Show all days` by default.
 * @attr {string} empty - What the list says when it has nothing; `Nothing here.` by default.
 * @fires {CustomEvent<{ item: Record<string, any> }>} open - The person pressed an item of an `openable` calendar: the record, in `detail.item`. It bubbles.
 * @fires {CustomEvent<{ day: string }>} add - The person pressed a day of an `addable` calendar, or its +: the day, such as `2026-12-28`, in `detail.day`. It bubbles.
 * @fires change - The person moved to another month: `month`, `first` and `last` tell which. It bubbles.
 * @cssstate narrow - The calendar is a small month with a list under it.
 */
export class SwellCalendar extends SwellShadowElement {
  static override styles = styles;
  static override template = TEMPLATE;
  static override observedAttributes = [
    ...SwellShadowElement.observedAttributes,
    ...FIELDS,
    ...Object.keys(WORDS),
    "aria-label",
    "month",
    "time-zone",
    "first-day",
    "openable",
    "addable",
  ];

  #items: readonly Item[] = [];
  /** The fields the host gave as functions; an attribute holds a name. */
  #functions: Partial<Record<FieldName, Get>> = {};
  /** `items` as last read, in the order they are laid out; none when they or how to read them changed. */
  #entries: Entry[] | undefined;
  #language: string | undefined;
  #formats: Formats | undefined;
  /** What each part of the shadow root shows, so one that shows the same is left alone, with its focus and a press on it. */
  #drawn = new WeakMap<Element, string>();
  /** The month and the today last drawn. */
  #shown = "";
  #today = "";
  /** The day in the tab order, which the arrow keys move from. */
  #day = "";
  /** The day whose items the narrow list shows, all days when empty. */
  #picked = "";
  /** The day whose list floats over the month. */
  #listed = "";
  /** The day whose list was open as the pointer went down: its light dismiss closes it before the click. */
  #pressed = "";
  /** The list closes because the focus left it, so the focus stays where it went. */
  #focusLeft = false;
  #narrow = false;
  #most = MOST;
  #unfollow: (() => void) | undefined;
  #tick: ReturnType<typeof setInterval> | undefined;
  /** A document without `ResizeObserver`, such as jsdom, keeps the wide month. */
  #resize =
    typeof ResizeObserver === "undefined"
      ? undefined
      : new ResizeObserver(() => this.#measure());

  constructor() {
    super();
    const root = this.shadowRoot as ShadowRoot;
    root.addEventListener("click", this.#onClick as EventListener);
    root.addEventListener("pointerdown", () => (this.#pressed = this.#listed));
    this.#grid.addEventListener("keydown", this.#onKeyDown);
    this.#grid.addEventListener("focusin", (event) => {
      const day = (event.target as Element).closest<HTMLElement>(".day");
      if (day?.dataset.day) this.#rove(day.dataset.day);
    });
    this.#panel.addEventListener("beforetoggle", (event) => {
      if (event.newState === "closed" && this.#listed) this.#onClose();
    });
    this.#panel.addEventListener("focusout", ({ relatedTarget }) => {
      if (
        !(relatedTarget instanceof Node) ||
        this.#panel.contains(relatedTarget)
      )
        return;
      this.#focusLeft = true;
      this.#panel.hidePopover();
    });
  }

  // The types of the properties are spelled out: the frameworks' declarations are made from their text.

  /** The records shown, plain objects; `null` shows none. */
  get items(): readonly Record<string, any>[] {
    return this.#items;
  }

  set items(value: readonly Record<string, any>[] | null | undefined) {
    this.#items = Array.isArray(value) ? (value as Item[]) : [];
    this.#entries = undefined;
    this.#render();
  }

  /** The field, or a function of the item, with the day or the time it starts. */
  get from(): string | ((item: any) => unknown) {
    return this.#field("from");
  }

  set from(value: string | ((item: any) => unknown)) {
    this.#setField("from", value);
  }

  /** The field, or a function of the item, with its last day or the time it ends. */
  get to(): string | ((item: any) => unknown) {
    return this.#field("to");
  }

  set to(value: string | ((item: any) => unknown)) {
    this.#setField("to", value);
  }

  /** The field, or a function of the item, with its text. */
  get itemLabel(): string | ((item: any) => unknown) {
    return this.#field("item-label");
  }

  set itemLabel(value: string | ((item: any) => unknown)) {
    this.#setField("item-label", value);
  }

  /** The field, or a function of the item, with its color: `success`, `warning`, `danger` or `neutral`. */
  get itemType(): string | ((item: any) => unknown) {
    return this.#field("item-type");
  }

  set itemType(value: string | ((item: any) => unknown)) {
    this.#setField("item-type", value);
  }

  /** The month shown, such as `2026-12`. */
  get month(): string {
    const month = this.getAttribute("month") ?? "";
    return /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month)
      ? month
      : this.#now().slice(0, 7);
  }

  set month(value: string) {
    this.setAttribute("month", value ?? "");
  }

  /** The first day shown, such as `2026-11-29`: a month's first week starts in the month before. */
  get first(): string {
    return this.#weeks()[0]?.[0] ?? "";
  }

  /** The last day shown. */
  get last(): string {
    return this.#weeks().at(-1)?.[6] ?? "";
  }

  get openable(): boolean {
    return this.hasAttribute("openable");
  }

  set openable(value: boolean) {
    this.toggleAttribute("openable", Boolean(value));
  }

  get addable(): boolean {
    return this.hasAttribute("addable");
  }

  set addable(value: boolean) {
    this.toggleAttribute("addable", Boolean(value));
  }

  override connectedCallback(): void {
    for (const name of [
      ...["items", "from", "to", "itemLabel", "itemType"],
      ...["month", "openable", "addable"],
    ])
      upgradeProperty(this, name);
    super.connectedCallback();
    this.#measure();
    this.#render();
    this.#resize?.observe(this);
    // A page left open overnight marks the new day.
    this.#tick = setInterval(() => {
      if (this.#now() !== this.#today) this.#render();
    }, 60_000);
    addEventListener("beforeprint", this.#print);
    addEventListener("afterprint", this.#print);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#resize?.disconnect();
    clearInterval(this.#tick);
    removeEventListener("beforeprint", this.#print);
    removeEventListener("afterprint", this.#print);
    if (this.#listed) this.#onClose();
  }

  protected override update(name: string): void {
    if (FIELDS.includes(name as FieldName)) {
      delete this.#functions[name as FieldName];
      this.#entries = undefined;
    }
    if (name === "time-zone") this.#entries = undefined;
    this.#render();
  }

  protected override extraStates(): string[] {
    return this.#narrow ? ["narrow"] : [];
  }

  #part(name: string): HTMLElement {
    return this.shadowRoot?.querySelector(`.${name}`) as HTMLElement;
  }

  get #grid(): HTMLElement {
    return this.#part("grid");
  }

  get #panel(): HTMLElement {
    return this.#part("panel");
  }

  #field(name: FieldName): Field {
    return (
      this.#functions[name] ??
      this.getAttribute(name) ??
      { from: "from", to: "to", "item-label": "label", "item-type": "" }[name]
    );
  }

  #setField(name: FieldName, value: Field | null | undefined) {
    if (typeof value === "function") {
      this.#functions[name] = value;
      this.#entries = undefined;
      this.#render();
      return;
    }
    if (this.#functions[name]) {
      delete this.#functions[name];
      this.#entries = undefined;
    }
    if (value == null) this.removeAttribute(name);
    else this.setAttribute(name, value);
    this.#render();
  }

  #word(name: Word): string {
    return this.getAttribute(name) ?? WORDS[name];
  }

  /** The host's zone; one the browser doesn't know counts as none. */
  get #zone(): string | undefined {
    const zone = this.getAttribute("time-zone") || undefined;
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: zone });
      return zone;
    } catch {
      return undefined;
    }
  }

  #now(): string {
    return momentOf(Date.now(), this.#zone)?.day ?? "";
  }

  #weeks(): string[][] {
    const own = parseInt(this.getAttribute("first-day") ?? "", 10);
    return weeksOf(
      this.month,
      own >= 0 && own <= 7 ? own % 7 : firstWeekday(navigator.language),
    );
  }

  #syncFormats(): Formats {
    const language = languageOf(this);
    if (!this.#formats || language !== this.#language) {
      this.#language = language;
      this.#formats = formatsOf(language);
    }
    return this.#formats;
  }

  /** Reads the items, in the order they take their lanes: what starts first, then what lasts longest, whole days before times, and the host's own order. */
  #read(): Entry[] {
    if (this.#entries) return this.#entries;
    const zone = this.#zone;
    const [from, to, label, type] = FIELDS.map((name) => {
      const field = this.#field(name);
      if (typeof field === "function") return field;
      return (item: Item): unknown =>
        field in item
          ? item[field]
          : field
              .split(".")
              .reduce<unknown>(
                (value, key) => (value as Item | null | undefined)?.[key],
                item,
              );
    }) as [Get, Get, Get, Get];
    this.#entries = this.#items
      .flatMap((item, index): Entry[] => {
        const starts =
          item && typeof item === "object" ? momentOf(from(item), zone) : null;
        if (!starts) return [];
        const ends = momentOf(to(item), zone);
        const kind = textOf(type(item));
        return [
          {
            index,
            id: textOf(item.id) || String(index),
            first: starts.day,
            last: lastDay(starts, ends),
            from: starts,
            to: ends,
            label: textOf(label(item)) || "–",
            type: TYPES.includes(kind) ? kind : "",
          },
        ];
      })
      .sort(
        (a, b) =>
          a.first.localeCompare(b.first) ||
          b.last.localeCompare(a.last) ||
          (a.from.time ?? 0) - (b.from.time ?? 0) ||
          a.index - b.index,
      );
    return this.#entries;
  }

  #on(day: string): Entry[] {
    return this.#read().filter(
      ({ first, last }) => first <= day && day <= last,
    );
  }

  /** The room the host gives decides between the month and the small month with its list. */
  #measure() {
    const width = this.offsetWidth;
    const narrow = width < NARROW + (this.#narrow ? SCROLLBAR : 0);
    if (!width || narrow === this.#narrow) return;
    this.#narrow = narrow;
    if (this.#listed) this.#panel.hidePopover();
    this.updateStates();
    this.#render();
  }

  /** Paper has no "2 more" to press, so it shows every item. */
  #print = ({ type }: Event) => {
    this.#most = type === "beforeprint" ? Infinity : MOST;
    this.#render();
  };

  /**
   * Draws what's in `box` again when `view`, all it shows, has changed.
   * The focus goes back to the same control, or to the box when that is gone.
   */
  #fill(box: HTMLElement, view: unknown, draw: () => Node[]) {
    const text = JSON.stringify(view);
    if (this.#drawn.get(box) === text) return;
    this.#drawn.set(box, text);
    const focused = this.shadowRoot?.activeElement as HTMLElement | null;
    const inside = focused && focused !== box && box.contains(focused);
    box.replaceChildren(...draw());
    if (!inside) return;
    const same = [...box.querySelectorAll<HTMLElement>("[data-key]")].find(
      ({ dataset }) => dataset.key === focused.dataset.key,
    );
    (same ?? box).focus({ preventScroll: true });
  }

  #render() {
    if (!this.isConnected) return;
    const formats = this.#syncFormats();
    const month = this.month;
    const weeks = this.#weeks();
    const days = weeks.flat();
    this.#today = this.#now();
    if (month !== this.#shown && !this.#picked.startsWith(month))
      this.#picked = "";
    if (
      !days.includes(this.#day) ||
      (month !== this.#shown && !this.#day.startsWith(month))
    )
      this.#day = this.#today.startsWith(month) ? this.#today : `${month}-01`;
    this.#shown = month;

    const title = formats.capital(formats.month.format(at(`${month}-01`)));
    const text = this.#part("title").firstElementChild as HTMLElement;
    if (text.textContent !== title) text.textContent = title;
    const name = this.getAttribute("aria-label");
    this.#grid.setAttribute("aria-label", name ? `${name}, ${title}` : title);
    this.#part("previous").setAttribute(
      "aria-label",
      this.#word("previous-label"),
    );
    this.#part("next").setAttribute("aria-label", this.#word("next-label"));
    this.#part("now").textContent = this.#word("today-label");

    this.#drawWeeks(weeks, month, formats);
    this.#rove(this.#day);
    this.#drawList(month, formats);
    if (this.#listed) {
      this.#fillPanel(formats);
      this.#place();
    }
  }

  #drawWeeks(weeks: string[][], month: string, formats: Formats) {
    const grid = this.#grid;
    const hadFocus = grid.contains(this.shadowRoot?.activeElement ?? null);
    while (grid.children.length > weeks.length + 1) grid.lastChild?.remove();
    while (grid.children.length < weeks.length + 1) {
      const names = !grid.children.length;
      const row = make("div", names ? "names" : "week");
      row.setAttribute("role", "row");
      for (let day = 0; day < 7; day++) {
        const cell = make("div", names ? "name" : "day");
        cell.setAttribute("role", names ? "columnheader" : "gridcell");
        row.append(cell);
      }
      grid.append(row);
    }
    const [names, ...rows] = [...grid.children] as HTMLElement[];
    weeks[0]?.forEach((day, index) => {
      const cell = names?.children[index] as HTMLElement;
      cell.textContent = formats.weekday.format(at(day));
      cell.setAttribute("aria-label", formats.weekdayName.format(at(day)));
    });
    weeks.forEach((week, row) =>
      this.#drawWeek(rows[row] as HTMLElement, week, month, formats),
    );
    if (hadFocus && !grid.contains(this.shadowRoot?.activeElement ?? null))
      this.#cell(this.#day)?.focus({ preventScroll: true });
  }

  #drawWeek(row: HTMLElement, week: string[], month: string, formats: Formats) {
    const { pieces, more } = this.#narrow
      ? { pieces: [], more: [] }
      : layOut(week, this.#read(), this.#most);
    pieces.sort((a, b) => a.lane - b.lane);
    const lanes = Math.max(
      1,
      ...pieces.map(({ lane }) => lane + 1),
      ...more.map((count) => (count ? this.#most + 1 : 0)),
    );
    row.style.setProperty("--_swell-calendar-lanes", String(lanes));
    week.forEach((day, column) => {
      const cell = row.children[column] as HTMLElement;
      const here = pieces.filter(
        ({ from, to }) => from <= column && column <= to,
      );
      const all = this.#narrow ? this.#on(day) : here.map(({ span }) => span);
      const shown =
        this.#narrow && all.length > MOST + 1 ? all.slice(0, MOST) : all;
      const left = (more[column] ?? 0) + all.length - shown.length;
      const moreText = left ? this.#count(left, formats) : "";
      const name = formats.day.format(at(day));
      const full = formats.capital(name);
      const outside = !day.startsWith(month);
      cell.dataset.day = day;
      cell.toggleAttribute("data-outside", outside);
      if (day === this.#today) cell.setAttribute("aria-current", "date");
      else cell.removeAttribute("aria-current");
      if (this.#narrow)
        cell.setAttribute("aria-selected", String(day === this.#picked));
      else cell.removeAttribute("aria-selected");
      const date = Number(day.slice(8));
      if (this.#narrow) {
        const number = formats.number.format(date);
        const dots = shown.slice(0, MOST).map(({ type }) => type);
        const said = [
          full,
          ...shown.map((entry) => nameOf(entry, formats)),
          ...(left ? [moreText] : []),
        ].join(", ");
        this.#fill(cell, ["small", number, dots, said], () => [
          ...this.#date(said, number),
          make("span", "dots", ...dots.map((type) => this.#dot(type))),
        ]);
        return;
      }
      // Where another month starts, its name says so.
      const number =
        date === 1 || (outside && day === this.first)
          ? formats.date.format(at(day))
          : formats.number.format(date);
      const add = this.addable ? this.#addLabel(name) : "";
      this.#fill(
        cell,
        [
          full,
          number,
          add,
          moreText,
          this.openable,
          here.map(({ span, ...place }) => [
            this.#view(span, formats),
            place,
            week[place.from] === span.first,
            week[place.to] === span.last,
          ]),
        ],
        () => [
          ...this.#date(full, number),
          ...here.map((piece) => this.#bar(piece, column, week, formats)),
          ...(left ? [this.#moreButton(day, moreText)] : []),
          ...(add ? [this.#addButton(day, add)] : []),
        ],
      );
    });
  }

  /** What is shown of an item, to tell whether it changed. */
  #view(entry: Entry, formats: Formats): unknown[] {
    const { index, id, type, label } = entry;
    return [index, id, type, label, whenOf(entry, formats)];
  }

  #count(count: number, formats: Formats): string {
    return this.#word("more-label").replace(
      "{count}",
      formats.number.format(count),
    );
  }

  #addLabel(day: string): string {
    return this.#word("add-label").replace("{day}", day);
  }

  /** The number of a day, which a screen reader says in full: what a day holds is its name. */
  #date(said: string, number: string): HTMLElement[] {
    const shown = make("span", "number", number);
    shown.setAttribute("aria-hidden", "true");
    return [make("span", "said", `${said} `), shown];
  }

  #dot(type: string): HTMLElement {
    const dot = make("span", "dot");
    dot.dataset.type = type;
    return dot;
  }

  /** What a press opens is a button; the rest is text. */
  #entry(entry: Entry, className: string, ...children: (Node | string)[]) {
    const element = make(
      this.openable ? "button" : "div",
      className,
      ...children,
    );
    if (element instanceof HTMLButtonElement) {
      element.type = "button";
      element.tabIndex = 0;
    }
    element.dataset.item = String(entry.index);
    element.dataset.key = `item:${entry.id}`;
    element.dataset.type = entry.type;
    return element;
  }

  /** The label, whose place the host's content for the item takes. */
  #label({ id, label }: Entry): HTMLElement {
    const slot = make("slot", "", label);
    slot.name = `item:${id}`;
    return make("span", "label", slot);
  }

  /** A part of an item in its week, drawn from its first day there. Each day after holds it too, unseen, for the keyboard and screen readers. */
  #bar(
    piece: Piece<Entry>,
    column: number,
    week: string[],
    formats: Formats,
  ): HTMLElement {
    const { span, from, to, lane } = piece;
    const when = whenOf(span, formats);
    const full = nameOf(span, formats);
    let bar: HTMLElement;
    if (column > from) {
      bar = this.#entry(span, "rest", make("span", "said", full));
    } else {
      const starts = week[from] === span.first;
      const label = this.#label(span);
      label.title = full;
      bar = this.#entry(span, "item", this.#dot(span.type));
      if (starts && span.from.time !== null) {
        const time = make("span", "time", formats.short(span.from.time));
        time.setAttribute("aria-hidden", "true");
        bar.append(time);
      }
      if (when) bar.append(make("span", "said", `${when} `));
      bar.append(label);
      bar.toggleAttribute(
        "data-whole",
        span.first !== span.last || span.from.time === null,
      );
      bar.toggleAttribute("data-before", !starts);
      bar.toggleAttribute("data-after", week[to] !== span.last);
      bar.style.setProperty("--_swell-calendar-span", String(to - from + 1));
    }
    bar.style.setProperty("--_swell-calendar-lane", String(lane));
    return bar;
  }

  #addButton(day: string, label: string): HTMLElement {
    const button = make("button", "add");
    button.type = "button";
    button.tabIndex = 0;
    button.dataset.key = `add:${day}`;
    button.dataset.add = day;
    button.setAttribute("aria-label", label);
    button.innerHTML = PLUS;
    return button;
  }

  #moreButton(day: string, label: string): HTMLElement {
    const button = make("button", "more", label);
    button.type = "button";
    button.dataset.key = `more:${day}`;
    button.dataset.more = day;
    button.style.setProperty("--_swell-calendar-lane", String(this.#most));
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-expanded", String(day === this.#listed));
    return button;
  }

  /** A day's heading and its items, one under another, with their hours in full: in the narrow list and in the list over the month. */
  #section(day: string, entries: Entry[], formats: Formats): HTMLElement {
    const name = formats.day.format(at(day));
    const heading = make("div", "heading", formats.capital(name));
    heading.setAttribute("role", "heading");
    heading.setAttribute("aria-level", "3");
    const top = make("div", "top", heading);
    if (day === this.#today) {
      heading.dataset.today = "";
      heading.append(make("span", "mark", ` · ${this.#word("today-label")}`));
    }
    if (this.addable) top.append(this.#addButton(day, this.#addLabel(name)));
    const section = make("div", "section", top);
    const rows = make("div", "rows");
    rows.setAttribute("role", "list");
    for (const entry of entries) {
      const row = make("div", "");
      row.setAttribute("role", "listitem");
      const item = this.#entry(
        entry,
        "row",
        this.#dot(entry.type),
        this.#label(entry),
      );
      const when = whenOf(entry, formats);
      if (when) item.append(" ", make("span", "when", when));
      row.append(item);
      rows.append(row);
    }
    section.append(
      entries.length ? rows : make("p", "empty", this.#word("empty")),
    );
    return section;
  }

  /** What a section shows, to tell whether it changed. */
  #sectionView(day: string, entries: Entry[], formats: Formats): unknown[] {
    return [
      formats.day.format(at(day)),
      day === this.#today && this.#word("today-label"),
      this.addable && this.#word("add-label"),
      this.openable,
      entries.length
        ? entries.map((entry) => this.#view(entry, formats))
        : this.#word("empty"),
    ];
  }

  /** The narrow list: the picked day, or each day of the month on which something starts, or goes on into the month. */
  #drawList(month: string, formats: Formats) {
    const list = this.#part("list");
    if (!this.#narrow) {
      this.#fill(list, null, () => []);
      return;
    }
    const days = new Map<string, Entry[]>();
    if (this.#picked) days.set(this.#picked, this.#on(this.#picked));
    else
      for (const entry of this.#read()) {
        if (entry.last < `${month}-01` || entry.first.slice(0, 7) > month)
          continue;
        const day = entry.first < month ? `${month}-01` : entry.first;
        days.set(day, [...(days.get(day) ?? []), entry]);
      }
    const all = this.#picked ? this.#word("all-label") : "";
    const sections = [...days];
    this.#fill(
      list,
      [
        all || this.#word("empty"),
        sections.map(([day, entries]) =>
          this.#sectionView(day, entries, formats),
        ),
      ],
      () => {
        const drawn: Node[] = sections.map(([day, entries]) =>
          this.#section(day, entries, formats),
        );
        if (!drawn.length) drawn.push(make("p", "empty", this.#word("empty")));
        if (all) {
          const button = make("swell-button", "all", all);
          button.setAttribute("type", "button");
          button.setAttribute("size", "xsmall");
          button.setAttribute("variant", "secondary");
          button.setAttribute("appearance", "outline");
          button.dataset.key = "all";
          drawn.push(button);
        }
        return drawn;
      },
    );
  }

  #cell(day: string): HTMLElement | null {
    return this.#grid.querySelector(`[data-day="${day}"]`);
  }

  /** Puts a day, with the controls it holds, in the tab order in place of the others. */
  #rove(day: string) {
    this.#day = day;
    for (const cell of this.#grid.querySelectorAll<HTMLElement>(".day")) {
      const stop = cell.dataset.day === day ? 0 : -1;
      cell.tabIndex = stop;
      for (const button of cell.querySelectorAll("button"))
        button.tabIndex = stop;
    }
  }

  /** Shows the month of a day, which the keyboard then moves from, and tells the host when it is another month. */
  #show(day: string) {
    this.#day = day;
    const month = day.slice(0, 7);
    if (month === this.month) return this.#render();
    this.setAttribute("month", month);
    if (this.#grid.contains(this.shadowRoot?.activeElement ?? null))
      this.#cell(day)?.focus();
    this.dispatchEvent(new Event("change", { bubbles: true }));
  }

  /** Lists a day alone; the picked day again, all days. */
  #pick(day: string) {
    this.#picked = day === this.#picked ? "" : day;
    this.#show(day);
  }

  #add(day: string) {
    if (this.#listed) this.#panel.hidePopover();
    this.dispatchEvent(
      new CustomEvent("add", { bubbles: true, detail: { day } }),
    );
  }

  #open(index: number) {
    const item = this.#items[index];
    // The list closes first and gives the focus back, so what the host opens gives it back there too.
    if (this.#listed) this.#panel.hidePopover();
    this.dispatchEvent(
      new CustomEvent("open", { bubbles: true, detail: { item } }),
    );
  }

  #onClick = (event: MouseEvent) => {
    const find = (selector: string) =>
      event
        .composedPath()
        .find(
          (node): node is HTMLElement =>
            node instanceof HTMLElement &&
            node.getRootNode() === this.shadowRoot &&
            node.matches(selector),
        );
    const pressed = this.#pressed;
    this.#pressed = "";
    const add = find(".add")?.dataset.add;
    const more = find(".more")?.dataset.more;
    const item = find("[data-item]")?.dataset.item;
    const day = find(".day")?.dataset.day;
    const month = `${this.month}-01`;
    if (find(".previous")) this.#show(addMonths(month, -1));
    else if (find(".next")) this.#show(addMonths(month, 1));
    else if (find(".now")) this.#toToday();
    else if (find(".all")) this.#pick(this.#picked);
    else if (add) this.#add(add);
    else if (more) {
      if (more !== pressed) this.#list(more);
    } else if (item) {
      if (this.openable) this.#open(Number(item));
    } else if (day) this.#press(day);
  };

  /** A press on a day itself. */
  #press(day: string) {
    if (this.#narrow) this.#pick(day);
    else if (this.addable) this.#add(day);
  }

  #toToday() {
    this.#picked = "";
    this.#show(this.#now());
  }

  #onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const cell = (event.target as Element).closest<HTMLElement>(".day");
    const day = cell?.dataset.day;
    if (!cell || !day) return;
    if (event.target === cell && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      if (!event.repeat) this.#press(day);
      return;
    }
    const forward = getComputedStyle(this).direction === "rtl" ? -1 : 1;
    const steps: Record<string, number> = {
      ArrowRight: forward,
      ArrowLeft: -forward,
      ArrowDown: 7,
      ArrowUp: -7,
    };
    const months: Record<string, number> = { PageUp: -1, PageDown: 1 };
    const week = cell.parentElement as HTMLElement;
    let next: string | undefined;
    if (event.key in steps) next = addDays(day, steps[event.key] ?? 0);
    else if (event.key in months) next = addMonths(day, months[event.key] ?? 0);
    else if (event.key === "Home")
      next = (week.firstElementChild as HTMLElement).dataset.day;
    else if (event.key === "End")
      next = (week.lastElementChild as HTMLElement).dataset.day;
    if (!next) return;
    event.preventDefault();
    // A day of the next month that shows already takes the focus where it is.
    if (event.key in months || !this.#cell(next)) this.#show(next);
    this.#cell(next)?.focus();
  };

  /** Opens the list of a day over the month and moves the focus into it. */
  #list(day: string) {
    this.#listed = day;
    this.#fillPanel(this.#syncFormats());
    this.#panel.showPopover();
    this.#place();
    this.#unfollow = follow(this, this.#place);
    this.#cell(day)
      ?.querySelector(".more")
      ?.setAttribute("aria-expanded", "true");
    (
      this.#panel.querySelector<HTMLElement>("button[data-item]") ?? this.#panel
    ).focus();
  }

  #fillPanel(formats: Formats) {
    const day = this.#listed;
    const entries = this.#on(day);
    this.#panel.setAttribute(
      "aria-label",
      formats.capital(formats.day.format(at(day))),
    );
    this.#fill(this.#panel, this.#sectionView(day, entries, formats), () => [
      this.#section(day, entries, formats),
    ]);
  }

  #place = () => {
    const cell = this.#cell(this.#listed);
    const anchor = cell?.querySelector(".more") ?? cell;
    if (anchor) place(anchor, this.#panel, this);
  };

  /** The list closes: its focus goes back to what opened it, and its slots to the month. */
  #onClose() {
    const cell = this.#cell(this.#listed);
    const more = cell?.querySelector<HTMLElement>(".more");
    this.#listed = "";
    this.#unfollow?.();
    this.#unfollow = undefined;
    more?.setAttribute("aria-expanded", "false");
    const active = this.shadowRoot?.activeElement ?? null;
    if (!this.#focusLeft && this.#panel.contains(active))
      (more ?? cell)?.focus();
    this.#focusLeft = false;
    this.#fill(this.#panel, null, () => []);
  }
}

defineElement("swell-calendar", SwellCalendar);

declare global {
  interface HTMLElementTagNameMap {
    "swell-calendar": SwellCalendar;
  }
}
