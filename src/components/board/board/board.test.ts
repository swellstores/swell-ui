import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import {
  emulatesForcedColors,
  inForcedColors,
  mount,
  probe,
  tabFromField,
} from "../../../testing/probe.ts";
import type { SwellBoard } from "./board.ts";
import "./board.ts";

const COLUMNS = [
  { id: "received", label: "Received" },
  { id: "progress", label: "In progress" },
  { id: "ready", label: "Ready" },
];

const repairs = () => [
  { id: "a", number: "R-1", status: "received" },
  { id: "b", number: "R-2", status: "progress" },
  { id: "c", number: "R-3", status: "received" },
];

interface MoveDetail {
  item: { id: string };
  from: string;
  to: string;
  revert: () => void;
}

function board(attributes = "", content = "", items: object[] = repairs()) {
  const el = mount<SwellBoard>(
    `<swell-board aria-label="Repairs" column="status" item-label="number" ${attributes}>${content}</swell-board>`,
  );
  el.columns = COLUMNS;
  el.items = items;
  return el;
}

const all = (el: Element, selector: string) => [
  ...(el.shadowRoot?.querySelectorAll<HTMLElement>(selector) ?? []),
];
const inner = (el: Element, selector: string) =>
  all(el, selector)[0] as HTMLElement;
/** The keys of the cards in each column, as the user sees them. */
const shown = (el: Element) =>
  all(el, ".column").map((column) =>
    [...column.querySelectorAll("slot")]
      .map((slot) => slot.name.slice(5))
      .join(),
  );
const card = (el: Element, id: string) =>
  inner(el, `slot[name="item:${id}"]`).closest(".card") as HTMLElement;
const menuButton = (el: Element, id: string) =>
  card(el, id).querySelector(".move") as HTMLElement;
/** What a screen reader hears, a moment after. */
const said = (el: Element) =>
  expect.poll(() => all(el, ".announcement").at(-1)?.textContent);
const lifted = (el: Element) => all(el, ".card:popover-open");
const column = (el: Element, at: number) =>
  all(el, ".column")[at] as HTMLElement;
const center = (element: Element) => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { clientX: left + width / 2, clientY: top + height / 2 };
};

/** The `move` events of `el` from now on. */
function moves(el: Element): MoveDetail[] {
  const details: MoveDetail[] = [];
  el.addEventListener("move", (event) =>
    details.push((event as CustomEvent<MoveDetail>).detail),
  );
  return details;
}

/** The ids of the items `el` opens from now on. */
function opens(el: Element): string[] {
  const ids: string[] = [];
  el.addEventListener("open", (event) =>
    ids.push((event as CustomEvent<{ item: { id: string } }>).detail.item.id),
  );
  return ids;
}

/** Sends a pointer event where a test needs a step of a drag, or a finger, which the browsers' test driver has none of. */
function point(type: string, target: EventTarget, init: PointerEventInit = {}) {
  const event = new PointerEvent(type, {
    bubbles: true,
    composed: true,
    cancelable: true,
    isPrimary: true,
    pointerId: 1,
    pointerType: "mouse",
    buttons: type === "pointerup" ? 0 : 1,
    ...init,
  });
  target.dispatchEvent(event);
}

/** Lifts a card with a mouse and takes it to the middle of a column; the caller lets it go. */
function drag(el: SwellBoard, id: string, to: Element) {
  // A pointer that isn't there can't be captured.
  el.setPointerCapture = () => {};
  const at = center(card(el, id));
  point("pointerdown", card(el, id), at);
  point("pointermove", window, { ...at, clientX: at.clientX + 10 });
  point("pointermove", window, center(to));
}

const frames = () =>
  new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(resolve)),
  );

/** The accessible name of what has the focus in the board. */
const focusedName = (el: Element) => {
  const focused = el.shadowRoot?.activeElement;
  return focused?.getAttribute("aria-label") ?? focused?.textContent;
};

// Wide enough for the columns to stand side by side.
beforeAll(() => page.viewport(1000, 800));

afterEach(() => {
  configure({});
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe("swell-board", () => {
  describe("columns and cards", () => {
    it("shows each item in the column of its field, in the order of the items, with the counts", async () => {
      const el = board();
      expect(shown(el)).toEqual(["a,c", "b", ""]);
      expect(all(el, ".count").map((count) => count.textContent)).toEqual([
        "2",
        "1",
        "0",
      ]);
      await expect
        .element(page.getByRole("group", { name: "Repairs" }))
        .toBeInTheDocument();
      await expect
        .element(page.getByRole("heading", { name: "Received 2", level: 2 }))
        .toBeInTheDocument();
      await expect
        .element(page.getByRole("list", { name: "Received 2" }))
        .toBeInTheDocument();
    });

    it("says so in a column without cards, in the host's word", () => {
      const el = board();
      const empty = () =>
        all(el, ".empty")
          .filter((each) => each.checkVisibility())
          .map((each) => each.textContent);
      expect(empty()).toEqual(["Nothing here yet."]);
      el.setAttribute("empty", "No repairs");
      expect(empty()).toEqual(["No repairs"]);
    });

    it("shows an item of no column in the first one", () => {
      const el = board("", "", [
        { id: 1, status: "lost" },
        { id: 2 },
        { id: 3, status: "ready" },
      ]);
      expect(shown(el)).toEqual(["1,2", "", "3"]);
    });

    it("reads a field inside a record, and one from a function", () => {
      const el = board('column="stage.id" item-label="bike.name"', "", [
        { id: "a", stage: { id: "ready" }, bike: { name: "Trek" } },
        { id: "b", stage: null, bike: undefined },
      ]);
      el.setAttribute("column", "stage.id");
      el.setAttribute("item-label", "bike.name");
      expect(shown(el)).toEqual(["b", "", "a"]);
      expect(card(el, "a").textContent).toContain("Trek");
      el.column = (item: { id: string }) =>
        item.id === "a" ? "progress" : "ready";
      el.itemLabel = (item: { id: string }) => `Bike ${item.id}`;
      expect(shown(el)).toEqual(["", "a", "b"]);
      expect(card(el, "a").textContent).toContain("Bike a");
      el.column = "stage.id";
      expect(el.getAttribute("column")).toBe("stage.id");
      expect(shown(el)).toEqual(["b", "", "a"]);
    });

    it("names a card by its label without item-label, and forgets a field that is null", () => {
      const el = board("", "", [{ id: "a", label: "Trek", number: "R-1" }]);
      const label = () => inner(el, ".label").textContent;
      expect(label()).toBe("R-1");
      el.itemLabel = null;
      expect(el.hasAttribute("item-label")).toBe(false);
      expect(label()).toBe("Trek");
    });

    it("names a card by its id, else by its place, when the field is empty", () => {
      const el = board("", "", [{ id: "x7" }, { number: null }]);
      expect(all(el, ".label").map((label) => label.textContent)).toEqual([
        "x7",
        "1",
      ]);
    });

    it("shows the host's content of an item in place of its name", () => {
      const el = board("", '<b slot="item:a">Trek</b>');
      const slot = inner(el, 'slot[name="item:a"]') as HTMLSlotElement;
      expect(slot.assignedElements()[0]?.textContent).toBe("Trek");
      expect(card(el, "a").querySelector(".label")?.checkVisibility()).toBe(
        false,
      );
    });

    it("takes no items, no columns, null records and two items with one id", () => {
      const el = board();
      el.items = null;
      expect(shown(el)).toEqual(["", "", ""]);
      el.columns = null;
      expect(shown(el)).toEqual([]);
      el.items = repairs();
      expect(shown(el)).toEqual([]);
      el.columns = [{ id: "received" }];
      expect(inner(el, ".title").textContent).toBe("received");
      el.items = [null, { id: 1 }, { id: 1 }] as unknown as object[];
      expect(all(el, ".card")).toHaveLength(2);
      el.items = { count: 1, results: repairs() } as unknown as object[];
      expect(all(el, ".card")).toHaveLength(0);
      el.columns = {} as unknown as [];
      expect(shown(el)).toEqual([]);
    });

    it("takes properties set before it is on the page", () => {
      const el = document.createElement("swell-board");
      el.columns = COLUMNS;
      el.items = repairs();
      el.column = "status";
      el.itemLabel = "number";
      document.body.append(el);
      expect(shown(el)).toEqual(["a,c", "b", ""]);
    });

    it("writes the counts in the nearest language, and in the browser's for a wrong one", () => {
      const items = Array.from({ length: 1200 }, (_, id) => ({ id }));
      const el = board("", "", items);
      (el.parentElement as HTMLElement).lang = "de";
      el.items = [...items];
      expect(inner(el, ".count").textContent).toBe("1.200");
      (el.parentElement as HTMLElement).lang = "not a language";
      el.items = [...items];
      expect(inner(el, ".count").textContent).toBe((1200).toLocaleString());
    });

    it("sets the level of the headings", () => {
      const el = board('level="3"');
      const level = () => inner(el, ".head").getAttribute("aria-level");
      expect(level()).toBe("3");
      el.setAttribute("level", "9");
      expect(level()).toBe("6");
      el.setAttribute("level", "none");
      expect(level()).toBe("2");
    });

    it("keeps the cards it has when the items change", () => {
      const el = board();
      const before = card(el, "a");
      el.items = [
        { id: "z", number: "R-9", status: "received" },
        ...repairs().map((item) => ({ ...item, number: `${item.number}!` })),
      ];
      expect(card(el, "a")).toBe(before);
      expect(before.textContent).toContain("R-1!");
      expect(shown(el)).toEqual(["z,a,c", "b", ""]);
    });
  });

  describe("moving by the menu", () => {
    it("moves the card at once, says so, and gives the host the item and both columns", async () => {
      const items = repairs();
      const el = board("", "", items);
      const moved = moves(el);
      await userEvent.click(menuButton(el, "a"));
      await expect
        .element(page.getByRole("menu", { name: "Move R-1" }))
        .toBeInTheDocument();
      await expect
        .element(
          page.getByRole("menuitemradio", { name: "Received", checked: true }),
        )
        .toBeInTheDocument();
      expect(focusedName(el)).toBe("Received");
      await userEvent.click(page.getByRole("menuitemradio", { name: "Ready" }));
      expect(shown(el)).toEqual(["c", "b", "a"]);
      expect(moved).toHaveLength(1);
      expect(moved[0]).toMatchObject({ from: "received", to: "ready" });
      expect(moved[0]?.item).toBe(items[0]);
      expect(items[0]?.status).toBe("received");
      await said(el).toBe("R-1 moved to Ready");
    });

    it("works by the keyboard alone, and the focus goes along with the card", async () => {
      const el = board("openable");
      tabFromField().after(el);
      await userEvent.tab();
      expect(focusedName(el)).toBe("R-1");
      await userEvent.tab();
      expect(el.shadowRoot?.activeElement).toBe(menuButton(el, "a"));
      await userEvent.keyboard("{Enter}");
      expect(focusedName(el)).toBe("Received");
      await userEvent.keyboard("{ArrowUp}");
      expect(focusedName(el)).toBe("Ready");
      await userEvent.keyboard("{ArrowDown}{ArrowDown}");
      expect(focusedName(el)).toBe("In progress");
      await userEvent.keyboard("{End}");
      expect(focusedName(el)).toBe("Ready");
      await userEvent.keyboard("{Home}{ArrowDown}{Enter}");
      expect(shown(el)).toEqual(["c", "a,b", ""]);
      expect(el.shadowRoot?.activeElement).toBe(menuButton(el, "a"));
    });

    it("closes with Escape and Tab, and by a second press", async () => {
      const el = board();
      const button = menuButton(el, "a");
      const open = () => inner(el, ".menu").matches(":popover-open");
      await userEvent.click(button);
      expect(open()).toBe(true);
      expect(button.ariaExpanded).toBe("true");
      await userEvent.click(button);
      expect(open()).toBe(false);
      expect(button.ariaExpanded).toBe("false");
      await userEvent.click(button);
      await userEvent.keyboard("{Escape}");
      expect(open()).toBe(false);
      expect(el.shadowRoot?.activeElement).toBe(button);
      await userEvent.keyboard("{Enter}");
      expect(open()).toBe(true);
      await userEvent.tab();
      expect(open()).toBe(false);
      expect(el.shadowRoot?.activeElement).toBe(menuButton(el, "c"));
    });

    it("does nothing for the column the card is in", async () => {
      const el = board();
      const moved = moves(el);
      await userEvent.click(menuButton(el, "a"));
      await userEvent.click(
        page.getByRole("menuitemradio", { name: "Received" }),
      );
      expect(moved).toHaveLength(0);
      expect(inner(el, ".menu").matches(":popover-open")).toBe(false);
    });

    it("speaks the host's words", async () => {
      const el = board(
        'move-label="{item} verschieben" moved-label="{item} ist jetzt in {column}"',
      );
      await userEvent.click(
        page.getByRole("button", { name: "R-1 verschieben" }),
      );
      await userEvent.click(page.getByRole("menuitemradio", { name: "Ready" }));
      await said(el).toBe("R-1 ist jetzt in Ready");
    });

    it("has no menu with a single column", () => {
      const el = board();
      el.columns = COLUMNS.slice(0, 1);
      expect(menuButton(el, "a").checkVisibility()).toBe(false);
    });

    it("opens with an arrow key, and goes to the column that is typed", async () => {
      const el = board();
      menuButton(el, "a").focus();
      await userEvent.keyboard("{ArrowDown}");
      expect(focusedName(el)).toBe("Received");
      await userEvent.keyboard("rea");
      expect(focusedName(el)).toBe("Ready");
    });

    it("moves to the column that was chosen when the host changes the columns meanwhile", async () => {
      const el = board();
      const moved = moves(el);
      const checked = () => inner(el, '.menu [aria-checked="true"]').innerText;
      await userEvent.click(menuButton(el, "a"));
      el.columns = [{ id: "new" }, ...COLUMNS.toReversed()];
      el.items = repairs().map((item) => ({ ...item, status: "progress" }));
      expect(checked()).toBe("In progress");
      const { left, right } = menuButton(el, "a").getBoundingClientRect();
      const menu = inner(el, ".menu").getBoundingClientRect();
      expect(menu.left).toBeLessThan(right);
      expect(menu.right).toBeGreaterThan(left);
      await userEvent.click(page.getByRole("menuitemradio", { name: "Ready" }));
      expect(moved.map(({ to }) => to)).toEqual(["ready"]);
      await userEvent.click(menuButton(el, "a"));
      el.columns = COLUMNS.slice(1);
      await userEvent.click(
        page.getByRole("menuitemradio", { name: "Received" }),
      );
      expect(moved).toHaveLength(1);
      expect(inner(el, ".menu").matches(":popover-open")).toBe(false);
    });

    it("closes when its card goes", async () => {
      const el = board();
      await userEvent.click(menuButton(el, "a"));
      el.items = repairs().slice(1);
      expect(inner(el, ".menu").matches(":popover-open")).toBe(false);
    });
  });

  describe("after a move", () => {
    function moveByMenu(el: Element, id: string, to: number) {
      menuButton(el, id).click();
      (all(el, ".menu button")[to] as HTMLElement).click();
    }

    it("puts the card back when the host reverts, once", async () => {
      const el = board();
      const moved = moves(el);
      moveByMenu(el, "a", 2);
      expect(shown(el)).toEqual(["c", "b", "a"]);
      moved[0]?.revert();
      expect(shown(el)).toEqual(["a,c", "b", ""]);
      await said(el).toBe("R-1 moved to Received");
      moveByMenu(el, "a", 1);
      moved[0]?.revert();
      expect(shown(el)).toEqual(["c", "a,b", ""]);
    });

    it("keeps a later move when an earlier one is reverted", () => {
      const el = board();
      const moved = moves(el);
      moveByMenu(el, "a", 1);
      moveByMenu(el, "a", 2);
      expect(moved[1]?.from).toBe("progress");
      moved[0]?.revert();
      expect(shown(el)).toEqual(["c", "b", "a"]);
      moved[1]?.revert();
      expect(shown(el)).toEqual(["a,c", "b", ""]);
    });

    it("follows a new record of the item", () => {
      const el = board();
      const moved = moves(el);
      moveByMenu(el, "a", 2);
      el.items = repairs().map((item) =>
        item.id === "a" ? { ...item, status: "progress" } : item,
      );
      expect(shown(el)).toEqual(["c", "a,b", ""]);
      moved[0]?.revert();
      expect(shown(el)).toEqual(["c", "a,b", ""]);
    });

    it("keeps the move while the host passes the same records again", () => {
      const items = repairs();
      const el = board("", "", items);
      moveByMenu(el, "a", 2);
      el.items = items.filter(({ id }) => id !== "c");
      expect(shown(el)).toEqual(["", "b", "a"]);
    });

    it("lets the host set the items while it handles the move", () => {
      const el = board();
      el.addEventListener("move", (event) => {
        const { item, to } = (event as CustomEvent<MoveDetail>).detail;
        el.items = repairs().map((each) =>
          each.id === item.id ? { ...each, status: to } : each,
        );
      });
      moveByMenu(el, "a", 2);
      expect(shown(el)).toEqual(["c", "b", "a"]);
      expect(lifted(el)).toHaveLength(0);
    });
  });

  describe("dragging", () => {
    it("moves a card with the mouse, and opens nothing", async () => {
      const el = board("openable");
      const moved = moves(el);
      const opened = opens(el);
      await userEvent.dragAndDrop(card(el, "a"), column(el, 2));
      expect(shown(el)).toEqual(["c", "b", "a"]);
      expect(moved).toHaveLength(1);
      expect(moved[0]).toMatchObject({ from: "received", to: "ready" });
      expect(opened).toEqual([]);
      await said(el).toBe("R-1 moved to Ready");
    });

    it("lifts the card above everything, keeps its room and marks the column under it", async () => {
      const el = board();
      const before = column(el, 0).getBoundingClientRect().height;
      drag(el, "a", column(el, 1));
      await frames();
      expect(lifted(el)).toEqual([card(el, "a")]);
      expect(el.matches(":state(dragging)")).toBe(true);
      expect(all(el, ".over")).toEqual([column(el, 1)]);
      expect(column(el, 0).getBoundingClientRect().height).toBe(before);
      point("pointermove", window, center(column(el, 0)));
      await frames();
      expect(all(el, ".over")).toEqual([]);
      point("pointerup", window, center(column(el, 0)));
      expect(el.matches(":state(dragging)")).toBe(false);
      expect(shown(el)).toEqual(["a,c", "b", ""]);
    });

    it("puts the card back with Escape, which closes nothing around the board", () => {
      const el = board();
      const moved = moves(el);
      const outside = vi.fn();
      document.body.addEventListener("keydown", outside, { once: true });
      drag(el, "a", column(el, 2));
      card(el, "a").dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Escape",
          bubbles: true,
          composed: true,
        }),
      );
      expect(outside).not.toHaveBeenCalled();
      point("pointerup", window, center(column(el, 2)));
      expect(moved).toHaveLength(0);
      expect(shown(el)).toEqual(["a,c", "b", ""]);
      document.body.removeEventListener("keydown", outside);
    });

    it("puts the card back when it is dropped far off the board, or its pointer is lost", () => {
      const el = board();
      const moved = moves(el);
      drag(el, "a", column(el, 2));
      const { bottom } = el.getBoundingClientRect();
      point("pointerup", window, { clientX: 100, clientY: bottom + 200 });
      expect(moved).toHaveLength(0);
      drag(el, "a", column(el, 2));
      point("pointercancel", window);
      expect(moved).toHaveLength(0);
      drag(el, "a", column(el, 2));
      point("pointermove", window, { ...center(column(el, 2)), buttons: 0 });
      expect(moved).toHaveLength(0);
      expect(el.matches(":state(dragging)")).toBe(false);
      expect(shown(el)).toEqual(["a,c", "b", ""]);
    });

    it("lifts a card under a finger that rests, not one that scrolls", async () => {
      const el = board();
      el.setPointerCapture = () => {};
      const moved = moves(el);
      const at = { ...center(card(el, "a")), pointerType: "touch" };
      const rest = () => new Promise((resolve) => setTimeout(resolve, 350));
      point("pointerdown", card(el, "a"), at);
      point("pointermove", window, { ...at, clientY: at.clientY + 20 });
      await rest();
      expect(el.matches(":state(dragging)")).toBe(false);
      point("pointerdown", card(el, "a"), at);
      point("pointermove", window, { ...at, clientY: at.clientY + 3 });
      const scroll = new Event("touchmove", {
        bubbles: true,
        composed: true,
        cancelable: true,
      });
      card(el, "a").dispatchEvent(scroll);
      expect(scroll.defaultPrevented).toBe(false);
      await rest();
      expect(el.matches(":state(dragging)")).toBe(true);
      const held = new Event("touchmove", {
        bubbles: true,
        composed: true,
        cancelable: true,
      });
      card(el, "a").dispatchEvent(held);
      expect(held.defaultPrevented).toBe(true);
      point("pointerup", window, {
        ...center(column(el, 2)),
        pointerType: "touch",
      });
      expect(moved.map(({ to }) => to)).toEqual(["ready"]);
    });

    it("scrolls the board while the card is held near its edge", async () => {
      const el = board('style="width: 500px"');
      const row = inner(el, ".row");
      expect(row.scrollWidth).toBeGreaterThan(500);
      drag(el, "a", column(el, 0));
      const { right, top } = row.getBoundingClientRect();
      const edge = { clientX: right - 5, clientY: top + 60 };
      point("pointermove", window, edge);
      await vi.waitFor(() =>
        expect(row.scrollLeft).toBeGreaterThanOrEqual(
          row.scrollWidth - row.clientWidth - 1,
        ),
      );
      point("pointerup", window, edge);
      expect(shown(el)).toEqual(["c", "b", "a"]);
    });

    it("shows new items when the card is let go", () => {
      const el = board();
      const moved = moves(el);
      drag(el, "a", column(el, 2));
      el.items = repairs().map((item) => ({ ...item, number: "New" }));
      expect(card(el, "a").textContent).not.toContain("New");
      point("pointerup", window, center(column(el, 2)));
      expect(shown(el)).toEqual(["c", "b", "a"]);
      expect(moved[0]?.item).toBe(el.items[0]);
      expect(card(el, "a").textContent).toContain("New");
    });

    it("moves nothing when the card went away during the drag", () => {
      const el = board();
      const moved = moves(el);
      drag(el, "a", column(el, 2));
      el.items = repairs().slice(1);
      point("pointerup", window, center(column(el, 2)));
      expect(moved).toHaveLength(0);
      expect(shown(el)).toEqual(["c", "b", ""]);
    });

    it("lifts no card that went away while it was pressed", () => {
      const el = board();
      const moved = moves(el);
      const errors: string[] = [];
      const listen = (event: ErrorEvent) => {
        event.preventDefault();
        errors.push(event.message);
      };
      addEventListener("error", listen);
      el.setPointerCapture = () => {};
      const at = center(card(el, "a"));
      point("pointerdown", card(el, "a"), at);
      el.items = repairs().slice(1);
      point("pointermove", window, { ...at, clientX: at.clientX + 60 });
      removeEventListener("error", listen);
      expect(errors).toEqual([]);
      expect(el.matches(":state(dragging)")).toBe(false);
      point("pointerup", window, center(column(el, 2)));
      expect(moved).toHaveLength(0);
    });

    it("ends when the board leaves the page", () => {
      const el = board();
      const moved = moves(el);
      drag(el, "a", column(el, 2));
      const parent = el.parentElement as HTMLElement;
      el.remove();
      point("pointerup", window);
      parent.append(el);
      expect(moved).toHaveLength(0);
      expect(lifted(el)).toHaveLength(0);
      expect(shown(el)).toEqual(["a,c", "b", ""]);
    });

    it("starts on no field, nor with another button", () => {
      const el = board("", '<input slot="item:a" aria-label="Note">');
      const input = el.querySelector("input") as HTMLElement;
      const at = center(input);
      point("pointerdown", input, at);
      point("pointermove", window, { ...at, clientX: at.clientX + 60 });
      expect(el.matches(":state(dragging)")).toBe(false);
      point("pointerdown", card(el, "c"), { ...at, button: 2 });
      point("pointermove", window, { ...at, clientX: at.clientX + 60 });
      expect(el.matches(":state(dragging)")).toBe(false);
    });

    it("brings the card to its place without motion when motion is off", async () => {
      configure({ motion: { duration: { base: "0ms" } } });
      const el = board();
      await userEvent.dragAndDrop(card(el, "a"), column(el, 2));
      expect(shown(el)).toEqual(["c", "b", "a"]);
      expect(lifted(el)).toHaveLength(0);
    });

    it("leaves nothing behind on the card once it landed", async () => {
      const el = board();
      await userEvent.dragAndDrop(card(el, "a"), column(el, 2));
      await vi.waitFor(() => expect(lifted(el)).toHaveLength(0));
      expect(card(el, "a").getAttributeNames()).toEqual(["class", "part"]);
      expect(card(el, "a").parentElement?.style.cssText).toBe("");
    });
  });

  describe("opening", () => {
    it("fires open for a press on the card, and for its button by the keyboard", async () => {
      const el = board("openable", '<p slot="item:a">Trek Domane</p>');
      const opened = opens(el);
      await userEvent.click(page.getByText("Trek Domane"));
      expect(opened).toEqual(["a"]);
      tabFromField().after(el);
      await userEvent.tab();
      expect(focusedName(el)).toBe("R-1");
      await userEvent.keyboard("{Enter}");
      expect(opened).toEqual(["a", "a"]);
    });

    it("opens once for a double click, and not for the menu or for controls on the card", async () => {
      const el = board(
        "openable",
        '<p slot="item:a"><a href="#here">Link</a> <button>Pay</button> Text</p>',
      );
      const opened = opens(el);
      await userEvent.click(page.getByRole("link", { name: "Link" }));
      await userEvent.click(page.getByRole("button", { name: "Pay" }));
      await userEvent.click(menuButton(el, "a"));
      await userEvent.keyboard("{Escape}");
      expect(opened).toEqual([]);
      await userEvent.dblClick(card(el, "b"));
      expect(opened).toEqual(["b"]);
      history.replaceState(null, "", " ");
      document.body.addEventListener(
        "click",
        (event) => event.preventDefault(),
        { once: true },
      );
      await userEvent.click(card(el, "b"));
      await frames();
      expect(opened).toEqual(["b"]);
    });

    it("opens nothing without openable", async () => {
      const el = board();
      const opened = opens(el);
      expect(el.openable).toBe(false);
      await userEvent.click(card(el, "a"));
      expect(opened).toEqual([]);
      expect(inner(el, ".open").checkVisibility()).toBe(false);
      el.openable = true;
      expect(el.hasAttribute("openable")).toBe(true);
      expect(inner(el, ".open").checkVisibility()).toBe(true);
    });
  });

  describe("focus", () => {
    it("stays with a card the host moves, and goes to the next one when the card goes", () => {
      const el = board("openable");
      const focused = () => el.shadowRoot?.activeElement;
      menuButton(el, "a").focus();
      el.items = repairs().map((item) => ({ ...item, status: "ready" }));
      expect(shown(el)).toEqual(["", "", "a,b,c"]);
      expect(focused()).toBe(menuButton(el, "a"));
      el.items = repairs()
        .slice(1)
        .map((item) => ({ ...item, status: "ready" }));
      expect(focused()).toBe(menuButton(el, "b"));
    });
  });

  describe("layout", () => {
    it("shares the width among the columns, at least 220px each, and scrolls in itself", () => {
      const el = board('style="width: 900px"');
      const widths = () =>
        all(el, ".column").map(
          (each) => each.getBoundingClientRect().width | 0,
        );
      expect(new Set(widths()).size).toBe(1);
      expect(widths()[0]).toBeGreaterThan(280);
      el.style.width = "600px";
      expect(widths()).toEqual([220, 220, 220]);
      expect(el.getBoundingClientRect().width).toBe(600);
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
        innerWidth,
      );
    });

    it("shows a column at a time on a phone", () => {
      const el = board('style="width: 340px"');
      expect(column(el, 0).getBoundingClientRect().width).toBeCloseTo(289, 0);
      expect(getComputedStyle(inner(el, ".row")).scrollSnapType).toBe(
        "x mandatory",
      );
      el.columns = COLUMNS.slice(0, 1);
      expect(column(el, 0).getBoundingClientRect().width).toBe(340);
    });

    it("keeps long names inside the cards and the headings", () => {
      const long = "R-1001-2026-WITHOUT-ANY-SPACE-".repeat(4);
      const el = board('style="width: 720px"', "", [
        { id: "a", number: long, status: "received" },
      ]);
      el.columns = [{ id: "received", label: long }, ...COLUMNS.slice(1)];
      const width = (column(el, 0).getBoundingClientRect().width | 0) + 1;
      expect(inner(el, ".list").scrollWidth).toBeLessThanOrEqual(width);
      expect(column(el, 0).scrollWidth).toBeLessThanOrEqual(width);
      expect(inner(el, ".title").title).toBe(long);
    });

    it("scrolls in each column when the host gives it a height", () => {
      const el = board(
        'style="height: 300px"',
        "",
        Array.from({ length: 40 }, (_, id) => ({ id, status: "received" })),
      );
      expect(el.getBoundingClientRect().height).toBe(300);
      const list = inner(el, ".list");
      expect(list.scrollHeight).toBeGreaterThan(list.clientHeight);
      expect(column(el, 0).getBoundingClientRect().bottom).toBeLessThanOrEqual(
        el.getBoundingClientRect().bottom,
      );
    });

    it("keeps to a narrow page, also inside a grid, and shows in a row of a flex container", () => {
      const grid = mount(
        '<div style="display: grid; width: 320px"><div><swell-board></swell-board></div></div>',
      );
      (grid.querySelector("swell-board") as SwellBoard).columns = COLUMNS;
      expect(grid.scrollWidth).toBe(320);
      const row = mount(
        '<div style="display: flex"><swell-board></swell-board></div>',
      );
      const el = row.firstElementChild as SwellBoard;
      el.columns = COLUMNS;
      expect(el.getBoundingClientRect().width).toBe(280);
    });

    it("gives the menu's button 24px, and its text a larger size", () => {
      const el = board();
      const { width, height } = menuButton(el, "a").getBoundingClientRect();
      expect([width, height]).toEqual([24, 24]);
      const text = () => parseFloat(getComputedStyle(card(el, "a")).fontSize);
      const before = text();
      el.setAttribute("size", "large");
      expect(text()).toBeGreaterThan(before);
    });
  });

  describe("theming", () => {
    it("draws the columns from its tokens", () => {
      configure({
        components: {
          board: {
            border: { radius: "3px" },
            color: { background: "#010203", border: "#040506" },
          },
        },
      });
      const el = board();
      const style = getComputedStyle(column(el, 0));
      expect(style.backgroundColor).toBe("rgb(1, 2, 3)");
      expect(style.borderTopColor).toBe("rgb(4, 5, 6)");
      expect(style.borderTopLeftRadius).toBe("3px");
      expect(getComputedStyle(card(el, "a")).backgroundColor).toBe(
        probe("var(--swell-color-background)"),
      );
    });

    it.runIf(emulatesForcedColors)(
      "marks the column under a dragged card in forced colors",
      async () => {
        const el = board();
        await inForcedColors(async () => {
          drag(el, "a", column(el, 1));
          await frames();
          expect(getComputedStyle(column(el, 1)).outlineStyle).toBe("solid");
          expect(getComputedStyle(column(el, 0)).outlineStyle).toBe("none");
          point("pointercancel", window);
        });
      },
    );
  });
});
