import { slottedText } from "../../../runtime/content.ts";
import { defineElement } from "../../../runtime/define.ts";
import { typeSearch } from "../../../runtime/search.ts";
import popoverStyles from "../popover/popover.css?inline";
import { SwellPopover } from "../popover/popover.ts";
import { SwellMenuItem } from "./menu-item.ts";
import styles from "./menu.css?inline";

/**
 * A menu: a short list of actions under the button that opens it, such as Edit, Duplicate and Delete of a record.
 * Each `<swell-menu-item>` fires its own `click` as it is chosen; by then the menu has closed and given the focus back to its button, so a dialog the item opens gives the focus back there too.
 * The arrow keys, Home and End move between the items, around the ends, and typing finds an item by the start of its label; Enter and Space choose it. Escape, Tab, a press outside the menu and the focus leaving it close it.
 * The menu sits as a popover does: under its button, or above it when there is more room there, at the button's start edge, or at its end edge when it would leave the window there.
 *
 * @tag swell-menu
 * @slot trigger - The host's button that opens and closes the menu, such as a `<swell-button type="button">`; one of an icon alone needs an `aria-label`. The menu sets its `aria-expanded` and `aria-haspopup`. A listener that cancels the press keeps the menu closed.
 * @slot - The items, `<swell-menu-item>` elements, with a `<swell-divider>` between groups of them.
 * @attr {boolean} open - The menu is open. Set it to open the menu without moving the focus; remove it to close the menu.
 * @attr {string} aria-label - The name of the menu; the name of its button by default.
 * @attr {"xsmall" | "small" | "medium" | "large" | "xlarge"} size - How large the items are; `medium` by default.
 * @fires {ToggleEvent} toggle - The menu opened or closed, as the `toggle` of a popover: a `ToggleEvent` with `oldState` and `newState`, which doesn't bubble and can't be cancelled.
 * @csspart panel - The floating list.
 */
export class SwellMenu extends SwellPopover {
  static override styles = popoverStyles + styles;
  static override template = `<slot name="trigger"></slot><div part="panel" role="menu" popover="auto" tabindex="-1"><slot></slot></div>`;
  static override popup = "menu";

  #search = typeSearch();

  constructor() {
    super();
    // Before the item's own listeners, so they find the menu closed and the focus on its button.
    this.addEventListener(
      "click",
      (event) => {
        const item = this.#itemOf(event);
        if (!item) return;
        if (item.disabled) {
          event.preventDefault();
          event.stopImmediatePropagation();
        } else this.open = false;
      },
      { capture: true },
    );
    this.addEventListener("keydown", this.#onKeyDown);
  }

  protected override get label(): string | null {
    const { trigger } = this;
    return (
      super.label ??
      trigger?.getAttribute("aria-label") ??
      (trigger && slottedText(trigger))
    );
  }

  protected override focusContent(): void {
    (this.#items()[0] ?? this.panel).focus();
  }

  /** The items the keyboard moves between. */
  #items(): SwellMenuItem[] {
    return [...this.querySelectorAll("swell-menu-item")].filter(
      (item) => item instanceof SwellMenuItem && !item.disabled && !item.hidden,
    );
  }

  #itemOf(event: Event): SwellMenuItem | null {
    const { target } = event;
    return target instanceof Element ? target.closest("swell-menu-item") : null;
  }

  #onKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented) return;
    const { key } = event;
    const item = this.#itemOf(event);
    const items = this.#items();
    if (!item) {
      // The arrow keys open the menu from its button too, and move into a menu that script opened.
      if (key !== "ArrowDown" && key !== "ArrowUp") return;
      event.preventDefault();
      this.open = true;
      items.at(key === "ArrowDown" ? 0 : -1)?.focus();
      return;
    }
    const index = items.indexOf(item);
    let next: SwellMenuItem | undefined;
    if (this.#search.takes(event)) next = this.#search.find(key, items, item);
    else if (key === "ArrowDown") next = items[(index + 1) % items.length];
    else if (key === "ArrowUp") next = items.at(index <= 0 ? -1 : index - 1);
    else if (key === "Home") next = items[0];
    else if (key === "End") next = items.at(-1);
    else if (key === "Tab") {
      // The focus goes on from the button, which has it once the menu closed.
      this.open = false;
      return;
    } else if (key === " ") item.click();
    // A link follows Enter by itself, also into a new tab.
    else if (key === "Enter" && !item.hasAttribute("href")) item.click();
    else return;
    event.preventDefault();
    next?.focus();
  };
}

defineElement("swell-menu", SwellMenu);

declare global {
  interface HTMLElementTagNameMap {
    "swell-menu": SwellMenu;
  }
}
