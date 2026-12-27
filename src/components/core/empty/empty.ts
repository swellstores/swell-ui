import { defineElement } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import styles from "./empty.css?inline";

const TEMPLATE = `<span class="icon" hidden><slot name="start"></slot></span><div class="words"><div class="heading" role="heading" aria-level="2" hidden></div><div class="body"><slot></slot></div></div><slot name="action"></slot>`;

/**
 * An empty state: what a list, a card or a page says while it has nothing to show, with what to do about it.
 * It is quiet and centered in the width it has. Say what will be here in `heading`, such as `No repairs yet`, and what brings it in a sentence.
 *
 * @tag swell-empty
 * @slot - A sentence under the heading, or alone.
 * @slot start - An icon above the heading; an svg is drawn at 20px, in a quiet box.
 * @slot action - What to do about it: a `<swell-button>`, two at most, the main one first.
 * @attr {string} heading - What isn't here, in a few words.
 * @attr {number} level - The level of the heading, 1 to 6; 2 by default.
 */
export class SwellEmpty extends SwellShadowElement {
  static override styles = styles;
  static override template = TEMPLATE;
  static override observedAttributes = [
    ...SwellShadowElement.observedAttributes,
    "heading",
    "level",
  ];

  constructor() {
    super();
    const icon = this.#find(".icon");
    const slot = icon.firstElementChild as HTMLSlotElement;
    slot.addEventListener("slotchange", () => {
      icon.hidden = slot.assignedElements().length === 0;
    });
  }

  protected override update(): void {
    const heading = this.#find(".heading");
    heading.textContent = this.getAttribute("heading");
    heading.hidden = !heading.textContent;
    const level = Number(this.getAttribute("level")) || 2;
    heading.setAttribute("aria-level", String(Math.min(Math.max(level, 1), 6)));
  }

  #find(selector: string): HTMLElement {
    return this.shadowRoot?.querySelector(selector) as HTMLElement;
  }
}

defineElement("swell-empty", SwellEmpty);

declare global {
  interface HTMLElementTagNameMap {
    "swell-empty": SwellEmpty;
  }
}
