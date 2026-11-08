import { defineElement } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import styles from "./link.css?inline";

const PASSED = ["href", "target", "rel"];

/**
 * A link. Its anchor lives in the shadow root and takes the focus for the element.
 *
 * @tag swell-link
 * @slot - The text of the link.
 * @slot start - An icon before the text, drawn at 15px, 6px from it.
 * @slot end - An icon after the text, drawn at 15px, 6px from it.
 * @attr {string} href - Where the link goes; without it the element is plain text.
 * @attr {string} target - Where to open the link.
 * @attr {string} rel - How the target relates to the page.
 * @attr {"primary" | "secondary"} variant - Which color the link takes; `secondary` is the text color.
 * @csspart link - The anchor.
 * @cssstate start-content - The link has content in its `start` slot.
 * @cssstate end-content - The link has content in its `end` slot.
 */
export class SwellLink extends SwellShadowElement {
  static override group = "link";
  static override styles = styles;
  static override template = `<a part="link"><slot name="start"></slot><slot></slot><slot name="end"></slot></a>`;
  static override shadowOptions: ShadowRootInit = {
    mode: "open",
    delegatesFocus: true,
  };
  static override observedAttributes = [
    ...SwellShadowElement.observedAttributes,
    ...PASSED,
  ];

  constructor() {
    super();
    for (const slot of this.shadowRoot?.querySelectorAll("slot[name]") ?? [])
      slot.addEventListener("slotchange", () => this.#syncSlots());
    // Showing or hiding an icon fires no `slotchange`.
    new MutationObserver(() => this.#syncSlots()).observe(this, {
      attributeFilter: ["hidden"],
      subtree: true,
    });
  }

  override connectedCallback(): void {
    this.#syncSlots();
    for (const name of PASSED) this.#sync(name);
    super.connectedCallback();
  }

  protected override update(name: string): void {
    if (PASSED.includes(name)) this.#sync(name);
  }

  /** Marks whether the link shows `start` and `end` content; on connect too, since `slotchange` comes after the current task. */
  #syncSlots() {
    for (const slot of this.shadowRoot?.querySelectorAll<HTMLSlotElement>(
      "slot[name]",
    ) ?? []) {
      const state = `${slot.name}-content`;
      if (slot.assignedElements().some((icon) => !icon.hasAttribute("hidden")))
        this.internals.states.add(state);
      else this.internals.states.delete(state);
    }
  }

  #sync(name: string) {
    const anchor = this.shadowRoot?.querySelector("a");
    const value = this.getAttribute(name);
    if (!anchor) return;
    if (value === null) anchor.removeAttribute(name);
    else anchor.setAttribute(name, value);
  }
}

defineElement("swell-link", SwellLink);

declare global {
  interface HTMLElementTagNameMap {
    "swell-link": SwellLink;
  }
}
