import { defineElement } from "../../../runtime/define.ts";
import {
  clickOnKeys,
  SwellShadowElement,
  syncTabStop,
} from "../../../runtime/element.ts";
import styles from "./link.css?inline";

/** The attributes the anchor takes from the element: its own `aria-label` names a link of an icon alone. */
const PASSED = ["href", "target", "rel", "aria-label"];

/**
 * A link. With `href`, its anchor lives in the shadow root and takes the focus for the element.
 *
 * Without `href` the element itself is a button that looks like the link: it takes the button role and the tab stop, fires `click` on Enter and Space, and never submits a form.
 * Its own `aria-label`, `aria-expanded` and `aria-controls` name and describe that button, so it can open a popover or a disclosure.
 * `role="button"` and `tabindex="0"` count as the kit's and leave when `href` comes; any other role or tabindex is the host's and stays.
 *
 * @tag swell-link
 * @slot - The text of the link.
 * @slot start - An icon before the text: 15px in text, 2px larger than the text in a plain link.
 * @slot end - An icon after the text: 15px in text, 2px larger than the text in a plain link.
 * @attr {string} href - Where the link goes; without it the element is a button. With it, the anchor is named by the element's own `aria-label`, as a link of an icon alone needs, or else by its content.
 * @attr {string} target - Where to open the link.
 * @attr {string} rel - How the target relates to the page.
 * @attr {"primary" | "secondary"} variant - Which color the link takes; `secondary` is the text color.
 * @attr {"underline" | "plain"} appearance - How the link is drawn: `underline`, the default, in the font of the text around it; `plain`, for a link on its own, without an underline, in the text of a field hint, at least 24px high. Only the attribute sets it.
 * @attr {"xsmall" | "small" | "medium" | "large" | "xlarge"} size - How large a plain link is: its text is one step smaller than the text of the size, at least 12px; `medium` by default. A link in text takes the font around it.
 * @csspart link - The anchor, or the content of the button without `href`.
 * @cssstate plain - The link is plain.
 * @cssstate start-content - The link has content in its `start` slot.
 * @cssstate end-content - The link has content in its `end` slot.
 */
export class SwellLink extends SwellShadowElement {
  static override group = "link";
  static override appearance = "link";
  static override appearances = ["plain"];
  static override styles = styles;
  static override template = `<span part="link"><slot name="start"></slot><slot></slot><slot name="end"></slot></span>`;
  static override observedAttributes = [
    ...SwellShadowElement.observedAttributes,
    ...PASSED,
  ];

  constructor() {
    super();
    clickOnKeys(this);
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

  /** Focuses the anchor with `href`, and the element itself without it. */
  override focus(options?: FocusOptions): void {
    if (this.hasAttribute("href"))
      this.shadowRoot?.querySelector("a")?.focus(options);
    else super.focus(options);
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

  /** Renders an anchor with the passed attributes while the element has `href`; without it the element is the button and its content sits in a span. The slots move along. */
  #syncLink() {
    const link = this.shadowRoot?.querySelector<HTMLElement>('[part="link"]');
    if (!link) return;
    const href = this.hasAttribute("href");
    const focused =
      (this.getRootNode() as Document | ShadowRoot).activeElement === this;
    if (!href && !this.hasAttribute("role"))
      this.setAttribute("role", "button");
    else if (href && this.getAttribute("role") === "button")
      this.removeAttribute("role");
    syncTabStop(this, !href);
    const tag = href ? "a" : "span";
    const next =
      link.localName === tag ? link : this.ownerDocument.createElement(tag);
    if (href)
      for (const name of PASSED) {
        const value = this.getAttribute(name);
        if (value === null) next.removeAttribute(name);
        else next.setAttribute(name, value);
      }
    if (next === link) return;
    next.setAttribute("part", "link");
    next.append(...link.childNodes);
    link.replaceWith(next);
    if (focused) this.focus({ preventScroll: true });
  }
}

defineElement("swell-link", SwellLink);

declare global {
  interface HTMLElementTagNameMap {
    "swell-link": SwellLink;
  }
}
