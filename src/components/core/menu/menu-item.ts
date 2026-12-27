import { slottedText } from "../../../runtime/content.ts";
import { defineElement, upgradeProperty } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import styles from "./menu-item.css?inline";

/** The attributes the anchor takes from the element. */
const PASSED = ["href", "target", "rel"];

/**
 * An item of a menu: an action, or with `href` a link. It lives only in a `<swell-menu>`, which closes as the item is chosen.
 * It fires `click` when it is chosen, with the pointer or the keyboard; a disabled one fires none.
 *
 * @tag swell-menu-item
 * @slot - The label.
 * @slot start - An icon before the label, 2px larger than the text, in the quiet color.
 * @attr {"destructive"} variant - Colors an item that destroys, such as Delete, in the destructive color.
 * @attr {string} href - Where the item leads; with it the item is a link.
 * @attr {string} target - Where to open the link.
 * @attr {string} rel - How the link's target relates to the page.
 * @attr {boolean} disabled - The item is shown but can't be chosen.
 */
export class SwellMenuItem extends SwellShadowElement {
  static override styles = styles;
  /** Without `href` the anchor is only a box around the content. */
  static override template = `<a><slot name="start"></slot><span class="label"><slot></slot></span></a>`;
  static override observedAttributes = [
    ...SwellShadowElement.observedAttributes,
    "disabled",
    ...PASSED,
  ];

  get disabled(): boolean {
    return this.hasAttribute("disabled");
  }

  set disabled(value: boolean) {
    this.toggleAttribute("disabled", Boolean(value));
  }

  /** The text of the item's label. */
  get label(): string {
    return slottedText(this);
  }

  override connectedCallback(): void {
    upgradeProperty(this, "disabled");
    this.#sync();
    super.connectedCallback();
  }

  /** Focuses the anchor with `href`, and the item itself without it. */
  override focus(options?: FocusOptions): void {
    if (this.#link) this.#link.focus(options);
    else super.focus(options);
  }

  /** Chooses the item; a link is followed. */
  override click(): void {
    if (this.#link) this.#link.click();
    else super.click();
  }

  protected override update(): void {
    this.#sync();
  }

  get #anchor(): HTMLAnchorElement {
    return this.shadowRoot?.querySelector("a") as HTMLAnchorElement;
  }

  /** The anchor while it leads somewhere. */
  get #link(): HTMLAnchorElement | null {
    return this.#anchor.hasAttribute("href") ? this.#anchor : null;
  }

  /** The anchor is the menu item of a link; the element itself is the item of an action and of a disabled link. */
  #sync() {
    const anchor = this.#anchor;
    for (const name of PASSED) {
      const value = this.disabled ? null : this.getAttribute(name);
      if (value === null) anchor.removeAttribute(name);
      else anchor.setAttribute(name, value);
    }
    const [item, box] = this.#link ? [anchor, this] : [this, anchor];
    item.setAttribute("role", "menuitem");
    item.tabIndex = -1;
    box.removeAttribute("role");
    box.removeAttribute("tabindex");
    if (this.disabled) this.setAttribute("aria-disabled", "true");
    else this.removeAttribute("aria-disabled");
  }
}

defineElement("swell-menu-item", SwellMenuItem);

declare global {
  interface HTMLElementTagNameMap {
    "swell-menu-item": SwellMenuItem;
  }
}
