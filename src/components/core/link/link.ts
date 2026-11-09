import { defineElement } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import styles from "./link.css?inline";

const PASSED = ["href", "target", "rel"];

/**
 * A link. Its anchor, or its button without `href`, lives in the shadow root and takes the focus for the element.
 *
 * Without `href` the element is a button that looks like the link: it fires `click` and never submits a form.
 *
 * @tag swell-link
 * @slot - The text of the link.
 * @slot start - An icon before the text: 15px in text, 2px larger than the text in a plain link.
 * @slot end - An icon after the text: 15px in text, 2px larger than the text in a plain link.
 * @attr {string} href - Where the link goes; without it the element is a button.
 * @attr {string} target - Where to open the link.
 * @attr {string} rel - How the target relates to the page.
 * @attr {"primary" | "secondary"} variant - Which color the link takes; `secondary` is the text color.
 * @attr {"underline" | "plain"} appearance - How the link is drawn: `underline`, the default, in the font of the text around it; `plain`, for a link on its own, without an underline, in the text of a field hint, at least 24px high. Only the attribute sets it.
 * @attr {"xsmall" | "small" | "medium" | "large" | "xlarge"} size - How large a plain link is: its text is one step smaller than the text of the size, at least 12px; `medium` by default. A link in text takes the font around it.
 * @csspart link - The anchor, or the button without `href`.
 * @cssstate plain - The link is plain.
 * @cssstate start-content - The link has content in its `start` slot.
 * @cssstate end-content - The link has content in its `end` slot.
 */
export class SwellLink extends SwellShadowElement {
  static override group = "link";
  static override appearance = "link";
  static override appearances = ["plain"];
  static override styles = styles;
  static override template = `<button type="button" tabindex="0" part="link"><slot name="start"></slot><slot></slot><slot name="end"></slot></button>`;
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
    this.#syncLink();
    super.connectedCallback();
  }

  protected override update(name: string): void {
    if (PASSED.includes(name)) this.#syncLink();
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

  /** Renders an anchor with the passed attributes while the element has `href`, and a button without it; the slots move along. */
  #syncLink() {
    const link = this.shadowRoot?.querySelector<HTMLElement>('[part="link"]');
    if (!link) return;
    const tag = this.hasAttribute("href") ? "a" : "button";
    const next =
      link.localName === tag ? link : this.ownerDocument.createElement(tag);
    if (tag === "a")
      for (const name of PASSED) {
        const value = this.getAttribute(name);
        if (value === null) next.removeAttribute(name);
        else next.setAttribute(name, value);
      }
    if (next === link) return;
    next.setAttribute("part", "link");
    if (tag === "button") {
      next.setAttribute("type", "button");
      // An explicit tabindex keeps the button in WebKit's Tab order, which skips native buttons as Safari does.
      next.setAttribute("tabindex", "0");
    }
    const focused = this.shadowRoot?.activeElement === link;
    next.append(...link.childNodes);
    link.replaceWith(next);
    if (focused) next.focus({ preventScroll: true });
  }
}

defineElement("swell-link", SwellLink);

declare global {
  interface HTMLElementTagNameMap {
    "swell-link": SwellLink;
  }
}
