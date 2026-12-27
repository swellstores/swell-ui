import { announce } from "../../../runtime/announce.ts";
import { fill } from "../../../runtime/content.ts";
import { milliseconds } from "../../../runtime/css.ts";
import { defineElement, upgradeProperty } from "../../../runtime/define.ts";
import { cloneTemplate, SwellShadowElement } from "../../../runtime/element.ts";
import { languageOf } from "../../../runtime/language.ts";
import { follow, place } from "../../../runtime/popup.ts";
import { afterClick } from "../../../runtime/press.ts";
import { fieldsOf, read } from "../../../runtime/records.ts";
import { typeSearch } from "../../../runtime/search.ts";
import styles from "./board.css?inline";

/* eslint-disable @typescript-eslint/no-explicit-any -- a function of the host's own record takes its own type */

type Item = Record<string, unknown>;

interface Card {
  key: string;
  item: Item;
  name: string;
  /** The card's row in its column, which keeps its room while the card is lifted. */
  place: HTMLElement;
  box: HTMLElement;
  open: HTMLButtonElement;
  label: HTMLElement;
  move: HTMLButtonElement;
  /** Ends the card's way to its place at once. */
  land?: () => void;
}

interface Column {
  id: string;
  name: string;
  section: HTMLElement;
  head: HTMLElement;
  title: HTMLElement;
  count: HTMLElement;
  list: HTMLElement;
  empty: HTMLElement;
}

/** A card the user moved, on top of its record until the host passes a new one. */
interface Move {
  item: Item;
  /** What the record said when the card moved: another value since is news from the host. */
  was: unknown;
  to: string;
}

/** A pointer held down on a card. */
interface Press {
  card: Card;
  pointer: number;
  touch: boolean;
  startX: number;
  startY: number;
  x: number;
  y: number;
  hold?: ReturnType<typeof setTimeout>;
  /** The card follows the pointer. */
  lift?: { scrollers: Element[]; over?: Column; frame: number; time: number };
}

/** How long a finger rests on a card before the card lifts, in ms: less than the browser's own long press. */
const HOLD = 300;
/** How far a mouse goes before a press is a drag, and a finger before it is a scroll, in px. */
const MOUSE_SLOP = 5;
const TOUCH_SLOP = 8;
/** How near an edge a dragged card scrolls what lies behind it, in px, and how fast at the edge, in px per second. */
const EDGE = 48;
const SPEED = 900;

/** Controls that need the pointer's way themselves, so no drag starts on them. */
const FIELDS =
  "input, select, textarea, [contenteditable], [role=combobox], [role=spinbutton], [role=slider]";
/** Controls in a card that keep their own press. */
const CONTROLS = `${FIELDS}, a[href], button, label, summary, [tabindex]`;

const TEMPLATE = `
  <div class="row" part="columns"></div>
  <div class="menu" role="menu" popover="auto"></div>`;

const COLUMN = {
  template: `<section class="column" part="column"><div class="head" role="heading"><span class="title"></span> <span class="count"></span></div><ul class="list" role="list"></ul><p class="empty"></p></section>`,
};

/** WebKit leaves a native button out of the Tab order, so each carries its own tab stop. */
const CARD = {
  template: `<li class="place"><div class="card" part="card"><button type="button" class="open" tabindex="0"></button><div class="content"><slot><span class="label"></span></slot></div><button type="button" class="move" tabindex="0" aria-haspopup="menu" aria-expanded="false"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.75"/><circle cx="12" cy="12" r="1.75"/><circle cx="19" cy="12" r="1.75"/></svg></button></div></li>`,
};

const OPTION = {
  template: `<button type="button" role="menuitemradio" tabindex="-1"><span class="name"></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg></button>`,
};

/** Builds `owner`'s markup, with a way to the element of each class in it. */
function build(owner: { template: string }) {
  const root = cloneTemplate(owner).firstElementChild as HTMLElement;
  return {
    root,
    find: <T extends HTMLElement = HTMLElement>(name: string) =>
      root.querySelector(`.${name}`) as T,
  };
}

let headings = 0;

function buildColumn(id: string): Column {
  const { root, find } = build(COLUMN);
  const column = {
    id,
    name: "",
    section: root,
    head: find("head"),
    title: find("title"),
    count: find("count"),
    list: find("list"),
    empty: find("empty"),
  };
  column.head.id = `column-${++headings}`;
  column.list.setAttribute("aria-labelledby", column.head.id);
  return column;
}

function buildCard(key: string, item: Item): Card {
  const { root, find } = build(CARD);
  root.querySelector("slot")?.setAttribute("name", `item:${key}`);
  return {
    key,
    item,
    name: "",
    place: root,
    box: find("card"),
    open: find("open"),
    label: find("label"),
    move: find("move"),
  };
}

/** A value as text, empty when it is missing. */
const text = (value: unknown) => (value == null ? "" : `${value as string}`);

/** Puts `nodes` into `parent` in their order and takes out the rest. One in its place stays there, as a node that moves loses its focus. */
function arrange(parent: Element, nodes: Element[]) {
  const kept = new Set(nodes);
  for (const child of [...parent.children])
    if (!kept.has(child)) child.remove();
  let next = parent.firstElementChild;
  for (const node of nodes)
    if (node === next) next = next.nextElementSibling;
    else parent.insertBefore(node, next);
}

/** Takes a card off the page into the top layer, where nothing clips or covers it, right above its place. */
function raise({ place, box }: Card) {
  const { left, top, width, height } = box.getBoundingClientRect();
  place.style.height = `${height}px`;
  box.popover = "manual";
  box.style.left = `${left}px`;
  box.style.top = `${top}px`;
  box.style.width = `${width}px`;
  box.style.height = `${height}px`;
  box.showPopover();
}

function lower({ place, box }: Card) {
  if (box.matches(":popover-open")) box.hidePopover();
  for (const [element, name] of [
    [box, "popover"],
    [box, "style"],
    [place, "style"],
  ] as const)
    element.removeAttribute(name);
}

/** Whether a press on `card` started on something in it that `controls` names. */
function startedOn(event: Event, card: Card, controls: string): boolean {
  const path = event.composedPath();
  return path
    .slice(0, path.indexOf(card.box))
    .some((node) => node instanceof Element && node.matches(controls));
}

/** How hard a pointer at `at` pushes an edge: 0 until `EDGE` before it, 1 at the edge and beyond, negative at the start. */
function push(at: number, start: number, end: number): number {
  const room = Math.min(EDGE, (end - start) / 4);
  if (at < start + room) return Math.max(-1, (at - start - room) / room);
  if (at > end - room) return Math.min(1, (at - end + room) / room);
  return 0;
}

/** The elements around `element` that scroll, itself first and the page last. */
function scrollersOf(element: Element): Element[] {
  const page = document.scrollingElement;
  const found: Element[] = [];
  let node: Node | null = element;
  while (node) {
    if (
      node instanceof Element &&
      node !== page &&
      node !== document.body &&
      /auto|scroll/.test(getComputedStyle(node).overflow)
    )
      found.push(node);
    node =
      (node instanceof Element && node.assignedSlot) ||
      (node instanceof ShadowRoot ? node.host : node.parentNode);
  }
  return page ? [...found, page] : found;
}

/** Scrolls what the pointer is near the edge of, across and down, each time the innermost element that can still go there. */
function scrollNear(x: number, y: number, scrollers: Element[], step: number) {
  for (const across of [true, false])
    for (const scroller of scrollers) {
      const box =
        scroller === document.scrollingElement
          ? new DOMRect(0, 0, innerWidth, innerHeight)
          : scroller.getBoundingClientRect();
      const by = across
        ? push(x, Math.max(0, box.left), Math.min(innerWidth, box.right))
        : push(y, Math.max(0, box.top), Math.min(innerHeight, box.bottom));
      if (!by) continue;
      const before = across ? scroller.scrollLeft : scroller.scrollTop;
      const distance = Math.sign(by) * Math.ceil(Math.abs(by) * step);
      scroller.scrollBy({
        [across ? "left" : "top"]: distance,
        behavior: "instant",
      });
      if (before !== (across ? scroller.scrollLeft : scroller.scrollTop)) break;
    }
}

/**
 * A board: records as cards in columns, such as repairs by their status, which the user drags from one column to another.
 * Give it `columns` and `items`, arrays of plain objects, from a script.
 * A mouse drags a card at once, a finger after resting on it for a moment, so the page still scrolls; Escape puts the card back. Every card also has a small menu with the columns, the way for the keyboard.
 * The card moves at once and `move` tells the host, which saves it, or calls `revert()` when that fails. In a column the cards keep the order of `items`.
 * The columns share the width, at least 220px each, and scroll sideways when they don't fit. With a height of its own, set by the host, each column scrolls by itself.
 * Name it with `aria-label`, such as `Repairs`, or `aria-labelledby`.
 *
 * @tag swell-board
 * @slot item:<id> - What the card of the item with this `id` shows, in place of its `item-label`: `<div slot="item:64f1">…</div>`. A link or a control in it keeps its own press. An item without an `id` goes by its place in `items`: `item:0`.
 * @attr {string} column - The field that says which column an item is in, such as `status`; dots reach inside, as in `stage.id`. An item in none of the columns shows in the first. As a property it also takes a function of the item.
 * @attr {string} item-label - The field with an item's text, such as `number`; `label` by default. An item without one shows its `id`. It is the text of its card, and its name for screen readers. As a property, `itemLabel`, it also takes a function of the item.
 * @attr {boolean} openable - A press on a card fires `open`.
 * @attr {string} empty - What a column without cards says; `Nothing here yet.` by default.
 * @attr {string} move-label - The name of a card's menu, with `{item}` for the item's name; `Move {item}` by default.
 * @attr {string} moved-label - What a screen reader hears once a card moved, with `{item}` and `{column}`; `{item} moved to {column}` by default.
 * @attr {number} level - The heading level of the columns, 1 to 6; 2 by default.
 * @attr {"xsmall" | "small" | "medium" | "large" | "xlarge"} size - How large the text and its spacing are; `medium` by default.
 * @attr {string} aria-label - The name of the board for screen readers.
 * @attr {string} aria-labelledby - The id of an element in the page that names the board in place of `aria-label`, such as its heading.
 * @fires {CustomEvent<{ item: any; from: string; to: string; revert: () => void }>} move - The user moved a card to another column, where it shows already: `detail` holds the item, as the host passed it, the `id` of both columns and `revert()`, which puts the card back when the host couldn't save it. It bubbles. A new record for the item in `items` wins over the move.
 * @fires {CustomEvent<{ item: any }>} open - The user pressed a card of an `openable` board, with its item in `detail.item`; it bubbles. A listener that cancels the click keeps it from firing.
 * @csspart columns - The row of columns.
 * @csspart column - A column: its heading and its cards.
 * @csspart card - A card.
 * @cssstate dragging - The user drags a card.
 */
export class SwellBoard extends SwellShadowElement {
  static override group = "board";
  static override styles = styles;
  static override template = TEMPLATE;
  static override observedAttributes = [
    ...SwellShadowElement.observedAttributes,
    "column",
    "item-label",
    "openable",
    "empty",
    "move-label",
    "level",
  ];

  #row: HTMLElement;
  #menu: HTMLElement;
  #given: readonly { id: string; label?: string }[] = [];
  #items: readonly object[] = [];
  #fields = fieldsOf(this);
  #columns: Column[] = [];
  #cards = new Map<string, Card>();
  #moves: Move[] = [];
  #press: Press | undefined;
  /** A drag has ended, so the click that ends its press opens nothing. */
  #dragged = false;
  /** The card whose menu is open, and the one whose menu was when the pointer went down: its light dismiss closes it before the click. */
  #menuCard: Card | undefined;
  #menuOnPress: Card | undefined;
  #search = typeSearch();
  #unfollow: (() => void) | undefined;

  constructor() {
    super();
    const find = (name: string) =>
      this.shadowRoot?.querySelector(`.${name}`) as HTMLElement;
    this.#row = find("row");
    this.#menu = find("menu");
    this.#row.addEventListener("pointerdown", this.#onPointerDown);
    this.#row.addEventListener("click", this.#onClick);
    // The arrow keys open the menu from its button too.
    this.#row.addEventListener("keydown", (event) => {
      const card = this.#cardAt(event);
      if (
        card?.move !== event.target ||
        !["ArrowDown", "ArrowUp"].includes(event.key)
      )
        return;
      event.preventDefault();
      this.#openMenu(card);
    });
    this.#menu.addEventListener("click", this.#onChoice);
    this.#menu.addEventListener("keydown", this.#onMenuKey);
    this.#menu.addEventListener("beforetoggle", (event) => {
      if (event.newState === "closed") this.#syncClosed();
    });
    const capture = { capture: true };
    this.addEventListener(
      "pointerdown",
      () => {
        this.#dragged = false;
        this.#menuOnPress = this.#menuCard;
      },
      capture,
    );
    this.addEventListener(
      "click",
      (event) => {
        if (!this.#dragged || !event.detail) return;
        event.preventDefault();
        event.stopPropagation();
      },
      capture,
    );
    // The browser's own drag of a link or an image, and what its long press opens, would end the board's.
    this.addEventListener("dragstart", (event) => {
      if (this.#press) event.preventDefault();
    });
    this.addEventListener("contextmenu", (event) => {
      if (this.#press?.touch) event.preventDefault();
    });
    // The finger that holds a card scrolls nothing. Safari asks only a listener that was there before the touch.
    this.addEventListener(
      "touchmove",
      (event) => {
        if (this.#press?.lift) event.preventDefault();
      },
      { passive: false },
    );
  }

  /** The columns in their order: `id` is what an item's `column` field holds, `label` the heading, the `id` without one. */
  get columns(): readonly { id: string; label?: string }[] | null | undefined {
    return this.#given;
  }

  set columns(
    value: readonly { id: string; label?: string }[] | null | undefined,
  ) {
    this.#given = Array.isArray(value) ? value.filter(Boolean) : [];
    this.#render();
  }

  /** The records, plain objects with an `id`. Set a new array when they change; the board leaves the records as they are. */
  get items(): readonly object[] | null | undefined {
    return this.#items;
  }

  set items(value: readonly object[] | null | undefined) {
    this.#items = Array.isArray(value) ? value : [];
    this.#moves = this.#moves.filter(({ item }) => this.#items.includes(item));
    this.#render();
  }

  /** The field that says which column an item is in, or a function of the item. */
  get column(): string | ((item: any) => unknown) {
    return this.#fields.get("column");
  }

  set column(value: string | ((item: any) => unknown) | null | undefined) {
    this.#fields.set("column", value);
    this.#render();
  }

  /** The field that names an item, or a function of the item. */
  get itemLabel(): string | ((item: any) => unknown) {
    return this.#fields.get("item-label") || "label";
  }

  set itemLabel(value: string | ((item: any) => unknown) | null | undefined) {
    this.#fields.set("item-label", value);
    this.#render();
  }

  get openable(): boolean {
    return this.hasAttribute("openable");
  }

  set openable(value: boolean) {
    this.toggleAttribute("openable", Boolean(value));
  }

  override connectedCallback(): void {
    for (const name of ["columns", "items", "column", "itemLabel", "openable"])
      upgradeProperty(this, name);
    if (!this.hasAttribute("role")) this.setAttribute("role", "group");
    super.connectedCallback();
    this.#render();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#release();
    // A popover that leaves the page closes without `beforetoggle` in Firefox and WebKit.
    this.#syncClosed();
  }

  protected override update(name: string): void {
    this.#fields.forget(name);
    this.#render();
  }

  protected override extraStates(): string[] {
    return this.#press?.lift ? ["dragging"] : [];
  }

  #columnOf(item: Item): Column | undefined {
    const own = read(item, this.column);
    const moved = this.#moves.findLast(
      (move) => move.item === item && move.was === own,
    );
    const id = text(moved ? moved.to : own);
    return (
      this.#columns.find((column) => text(column.id) === id) ?? this.#columns[0]
    );
  }

  /** Draws the columns and the cards. Those on the page stay, with their focus and what the host put in them. */
  #render() {
    // What changes during a drag shows when it ends.
    if (!this.isConnected || this.#press?.lift) return;
    const focused = this.shadowRoot?.activeElement as HTMLElement | null;
    const around = focused?.closest(".place");
    const list = around?.parentElement;
    const index = around && list ? [...list.children].indexOf(around) : 0;
    for (const card of this.#cards.values()) card.land?.();

    const previous = this.#columns;
    this.#columns = this.#given.map(({ id, label }) => {
      const column =
        previous.find((column) => column.id === id) ?? buildColumn(id);
      this.#syncColumn(column, text(label ?? id));
      return column;
    });
    arrange(
      this.#row,
      this.#columns.map(({ section }) => section),
    );

    const cards = new Map<string, Card>();
    const places = new Map(
      this.#columns.map((column) => [column, [] as HTMLElement[]]),
    );
    this.#items.forEach((record, at) => {
      const item = record as Item | null;
      if (!item) return;
      let key = text(item.id ?? at);
      // Two items with one id are still two cards.
      while (cards.has(key)) key += "+";
      const card = this.#cards.get(key) ?? buildCard(key, item);
      cards.set(key, card);
      this.#syncCard(card, item, key);
      const column = this.#columnOf(item);
      if (column) places.get(column)?.push(card.place);
    });
    this.#cards = cards;
    for (const [column, own] of places) {
      arrange(column.list, own);
      column.count.textContent = own.length.toLocaleString(languageOf(this));
      column.list.hidden = !own.length;
      column.empty.hidden = own.length > 0;
    }
    // With no card to focus, the row takes the keys that scroll it.
    if (cards.size) this.#row.removeAttribute("tabindex");
    else this.#row.tabIndex = 0;

    const open = this.#menuCard;
    if (open && cards.get(open.key) !== open) this.#menu.hidePopover();
    else if (open) {
      this.#syncMenu(open);
      this.#placeMenu();
    }
    // A card that moved takes its focus along; one that is gone leaves it to the card in its place.
    if (!around || focused === this.shadowRoot?.activeElement) return;
    const next = around.isConnected
      ? focused
      : list?.children[
          Math.min(index, list.children.length - 1)
        ]?.querySelector<HTMLElement>(`.${focused?.className}`);
    next?.focus({ preventScroll: true });
  }

  #syncColumn(column: Column, name: string) {
    column.name = name;
    column.title.textContent = name;
    column.title.title = name;
    const level = Number(this.getAttribute("level")) || 2;
    column.head.setAttribute(
      "aria-level",
      String(Math.min(Math.max(level, 1), 6)),
    );
    column.empty.textContent =
      this.getAttribute("empty") ?? "Nothing here yet.";
  }

  #syncCard(card: Card, item: Item, key: string) {
    card.item = item;
    card.name = text(read(item, this.itemLabel)) || key;
    card.label.textContent = card.name;
    // The button over the card says the name; the text under it would say it again.
    card.label.ariaHidden = this.openable ? "true" : null;
    card.open.hidden = !this.openable;
    card.open.setAttribute("aria-label", card.name);
    card.move.hidden = this.#columns.length < 2;
    const label = this.#moveLabel(card);
    card.move.setAttribute("aria-label", label);
    card.move.title = label;
  }

  #moveLabel(card: Card): string {
    return fill(this.getAttribute("move-label") ?? "Move {item}", {
      item: card.name,
    });
  }

  /** Moves a card the user moved, and tells the page. */
  #move(card: Card, to: Column, from: DOMRect) {
    const { item } = card;
    const source = this.#columnOf(item);
    if (!source || source === to) return;
    const move = { item, was: read(item, this.column), to: to.id };
    this.#moves.push(move);
    this.#show(card, from);
    this.dispatchEvent(
      new CustomEvent("move", {
        bubbles: true,
        detail: {
          item,
          from: source.id,
          to: to.id,
          revert: () => {
            const at = this.#moves.indexOf(move);
            if (at < 0) return;
            const box = card.box.getBoundingClientRect();
            const before = this.#columnOf(item);
            this.#moves.splice(at, 1);
            if (this.#columnOf(item) !== before) this.#show(card, box);
          },
        },
      }),
    );
  }

  /** Draws a card in its new column, on its way there from where it was, and says so. */
  #show(card: Card, from: DOMRect) {
    this.#render();
    if (card.move.matches(":focus"))
      card.place.scrollIntoView({ block: "nearest", inline: "nearest" });
    this.#fly(card, from);
    announce(
      this.shadowRoot as ShadowRoot,
      fill(this.getAttribute("moved-label") ?? "{item} moved to {column}", {
        item: card.name,
        column: this.#columnOf(card.item)?.name ?? "",
      }),
      "status",
    );
  }

  /** Brings a card from where it was on the screen to its place, above everything on the way. */
  #fly(card: Card, from: DOMRect) {
    if (this.#press?.lift || !card.box.isConnected) return;
    const style = getComputedStyle(this);
    const duration = milliseconds(
      style.getPropertyValue("--swell-motion-duration-base"),
    );
    const to = card.box.getBoundingClientRect();
    const x = from.left - to.left;
    const y = from.top - to.top;
    if (!duration || (!x && !y)) return;
    raise(card);
    card.land = () => {
      card.land = undefined;
      animation?.cancel();
      lower(card);
    };
    let animation: Animation | undefined;
    try {
      animation = card.box.animate(
        [{ translate: `${x}px ${y}px` }, { translate: "0 0" }],
        { duration, easing: style.getPropertyValue("--swell-motion-easing") },
      );
      animation.onfinish = () => card.land?.();
    } catch {
      // An easing the browser can't parse throws; the card is then in its place at once.
      card.land();
    }
  }

  #cardAt(event: Event): Card | undefined {
    const path = event.composedPath();
    return [...this.#cards.values()].find((card) => path.includes(card.place));
  }

  #onClick = (event: MouseEvent) => {
    const card = this.#cardAt(event);
    if (!card) return;
    if (event.composedPath().includes(card.move)) {
      if (!event.detail || this.#menuOnPress !== card) this.#openMenu(card);
      return;
    }
    if (
      !this.openable ||
      (event.composedPath()[0] !== card.open &&
        startedOn(event, card, CONTROLS))
    )
      return;
    const { item } = card;
    afterClick(event, () =>
      this.dispatchEvent(
        new CustomEvent("open", { bubbles: true, detail: { item } }),
      ),
    );
  };

  #onPointerDown = (event: PointerEvent) => {
    const card = this.#cardAt(event);
    if (
      !card ||
      this.#press ||
      !event.isPrimary ||
      event.button ||
      event.ctrlKey ||
      this.#columns.length < 2 ||
      startedOn(event, card, FIELDS)
    )
      return;
    card.land?.();
    const press: Press = {
      card,
      pointer: event.pointerId,
      touch: event.pointerType !== "mouse",
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
    };
    this.#press = press;
    if (press.touch) press.hold = setTimeout(() => this.#lift(press), HOLD);
    addEventListener("pointermove", this.#onPointerMove);
    addEventListener("pointerup", this.#onPointerEnd);
    addEventListener("pointercancel", this.#onPointerEnd);
  };

  #onPointerMove = (event: PointerEvent) => {
    const press = this.#press;
    if (event.pointerId !== press?.pointer) return;
    press.x = event.clientX;
    press.y = event.clientY;
    // A button let go where the page couldn't see it, such as over a dialog of the browser.
    if (!press.touch && !(event.buttons & 1)) this.#cancel();
    else if (press.lift) this.#follow(press);
    else {
      const way = Math.hypot(press.x - press.startX, press.y - press.startY);
      if (way < (press.touch ? TOUCH_SLOP : MOUSE_SLOP)) return;
      if (press.touch) this.#release();
      else this.#lift(press);
    }
  };

  #onPointerEnd = (event: PointerEvent) => {
    const press = this.#press;
    if (event.pointerId !== press?.pointer) return;
    if (event.type === "pointercancel") {
      this.#cancel();
      return;
    }
    press.x = event.clientX;
    press.y = event.clientY;
    this.#aim(press);
    const to = press.lift?.over;
    const from = press.card.box.getBoundingClientRect();
    this.#release();
    if (to && this.#columns.includes(to) && press.card.place.isConnected)
      this.#move(press.card, to, from);
    else if (press.lift) this.#fly(press.card, from);
  };

  /** Escape puts the card back, and closes nothing around the board. */
  #onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    this.#cancel();
  };

  /** Lifts the card off the page, to follow the pointer until it is let go. */
  #lift(press: Press) {
    // The host took the card away while it was pressed.
    if (!press.card.place.isConnected) {
      this.#release();
      return;
    }
    // The events reach the board wherever the pointer goes, out of a frame too, and when the host redraws what the card shows.
    this.setPointerCapture(press.pointer);
    if (this.#menuCard) this.#menu.hidePopover();
    raise(press.card);
    press.lift = { scrollers: scrollersOf(this.#row), frame: 0, time: 0 };
    addEventListener("keydown", this.#onKeyDown, { capture: true });
    this.updateStates();
    this.#follow(press);
    press.lift.frame = requestAnimationFrame(this.#onFrame);
  }

  #follow({ card, x, y, startX, startY }: Press) {
    card.box.style.translate = `${x - startX}px ${y - startY}px`;
  }

  /** Marks the column under the pointer, the nearest one while the pointer is about the board, unless the card is from there. */
  #aim({ card, lift, x, y }: Press) {
    if (!lift) return;
    const row = this.#row.getBoundingClientRect();
    const away = (at: number, start: number, end: number) =>
      Math.max(start - at, 0, at - end);
    let over: Column | undefined;
    if (
      away(x, row.left, row.right) < EDGE &&
      away(y, row.top, row.bottom) < EDGE
    ) {
      const seen = Math.min(Math.max(x, row.left), row.right);
      let least = Infinity;
      for (const column of this.#columns) {
        const { left, right } = column.section.getBoundingClientRect();
        const distance = away(seen, left, right);
        if (distance < least) [least, over] = [distance, column];
      }
      if (over === this.#columnOf(card.item)) over = undefined;
    }
    if (over === lift.over) return;
    lift.over?.section.classList.remove("over");
    over?.section.classList.add("over");
    lift.over = over;
  }

  #onFrame = (time: number) => {
    const press = this.#press;
    if (!press?.lift) return;
    const { lift, x, y } = press;
    const passed = lift.time ? Math.min(time - lift.time, 50) : 0;
    lift.time = time;
    scrollNear(
      x,
      y,
      [...(lift.over ? [lift.over.list] : []), ...lift.scrollers],
      (SPEED * passed) / 1000,
    );
    this.#aim(press);
    lift.frame = requestAnimationFrame(this.#onFrame);
  };

  /** Ends the press with the card back in its column. */
  #cancel() {
    const press = this.#press;
    const from = press?.card.box.getBoundingClientRect();
    this.#release();
    if (press?.lift && from) this.#fly(press.card, from);
  }

  /** Lets go of the card, where it is. */
  #release() {
    const press = this.#press;
    if (!press) return;
    this.#press = undefined;
    clearTimeout(press.hold);
    removeEventListener("pointermove", this.#onPointerMove);
    removeEventListener("pointerup", this.#onPointerEnd);
    removeEventListener("pointercancel", this.#onPointerEnd);
    if (!press.lift) return;
    removeEventListener("keydown", this.#onKeyDown, { capture: true });
    cancelAnimationFrame(press.lift.frame);
    press.lift.over?.section.classList.remove("over");
    lower(press.card);
    this.#dragged = true;
    this.updateStates();
    this.#render();
  }

  #openMenu(card: Card) {
    this.#menuCard = card;
    const label = this.#moveLabel(card);
    this.#menu.setAttribute("aria-label", label);
    // The menu's name says the title.
    const title = document.createElement("div");
    title.className = "menu-title";
    title.ariaHidden = "true";
    title.textContent = label;
    title.title = label;
    this.#menu.replaceChildren(
      title,
      ...this.#columns.map(({ id, name }) => {
        const { root, find } = build(OPTION);
        (root as HTMLButtonElement).value = text(id);
        find("name").textContent = name;
        return root;
      }),
    );
    this.#syncMenu(card);
    card.move.setAttribute("aria-expanded", "true");
    this.#menu.showPopover();
    this.#placeMenu();
    this.#unfollow = follow(card.move, this.#placeMenu);
    this.#menu.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
  }

  /** Checks the column the card is in, also when the host moves it under the open menu. */
  #syncMenu({ item }: Card) {
    const own = text(this.#columnOf(item)?.id);
    for (const option of this.#menu.querySelectorAll("button"))
      option.ariaChecked = String(option.value === own);
  }

  #placeMenu = () => {
    const card = this.#menuCard;
    if (card)
      this.#menu.classList.toggle("above", place(card.move, this.#menu, this));
  };

  /** The menu closed: the focus goes from it back to its card. */
  #syncClosed() {
    const card = this.#menuCard;
    if (!card) return;
    this.#menuCard = undefined;
    this.#unfollow?.();
    card.move.setAttribute("aria-expanded", "false");
    if (this.#menu.contains(this.shadowRoot?.activeElement ?? null))
      card.move.focus();
  }

  #onChoice = (event: Event) => {
    const option = (event.target as Element).closest("button");
    const card = this.#menuCard;
    if (!card || !option) return;
    this.#menu.hidePopover();
    // The host may have changed the columns since the menu opened.
    const to = this.#columns.find(({ id }) => text(id) === option.value);
    if (to) this.#move(card, to, card.box.getBoundingClientRect());
  };

  #onMenuKey = (event: KeyboardEvent) => {
    const options = [...this.#menu.querySelectorAll("button")];
    const index = options.indexOf(
      this.shadowRoot?.activeElement as HTMLButtonElement,
    );
    const { key } = event;
    let next: HTMLButtonElement | undefined;
    if (this.#search.takes(event)) {
      const items = options.map((option) => ({
        option,
        label: option.textContent,
      }));
      next = this.#search.find(key, items, items[index])?.option;
    } else if (key === "ArrowDown")
      next = options[(index + 1) % options.length];
    else if (key === "ArrowUp") next = options.at(index - 1);
    else if (key === "Home") next = options[0];
    else if (key === "End") next = options.at(-1);
    else {
      // From the card's button, where the focus goes back to, Tab goes on.
      if (key === "Tab") this.#menu.hidePopover();
      return;
    }
    event.preventDefault();
    next?.focus();
  };
}

defineElement("swell-board", SwellBoard);

declare global {
  interface HTMLElementTagNameMap {
    "swell-board": SwellBoard;
  }
}
