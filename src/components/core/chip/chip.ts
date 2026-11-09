import { defineElement } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import styles from "./chip.css?inline";

/** WebKit leaves a native button out of the Tab order, so the remove button carries its own tab stop. */
const TEMPLATE = `<slot name="start"></slot><slot></slot><button type="button" part="remove" tabindex="0"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>`;

/**
 * A chip: a short value the shopper can remove, such as an applied discount code or gift card.
 * Its remove button fires `remove`; the host removes the chip and moves the focus, for example to the code field.
 *
 * @tag swell-chip
 * @slot - The value.
 * @slot start - An icon before the value, drawn 2px larger than the text.
 * @attr {"xsmall" | "small" | "medium" | "large" | "xlarge"} size - How large the chip is; `medium` by default. Its remove button is as high as the chip, at least 24px.
 * @attr {string} remove-label - The name of the remove button in the host's language, such as `Remove WELCOME10`; every chip needs one.
 * @fires remove - The shopper pressed the remove button; it bubbles, and the chip stays in the page.
 * @csspart remove - The remove button.
 */
export class SwellChip extends SwellShadowElement {
  static override styles = styles;
  static override template = TEMPLATE;
  static override observedAttributes = [
    ...SwellShadowElement.observedAttributes,
    "remove-label",
  ];

  constructor() {
    super();
    // The second click of a double click (`detail` 2) would remove the value twice.
    this.#button.addEventListener("click", (event) => {
      if (event.detail <= 1)
        this.dispatchEvent(new Event("remove", { bubbles: true }));
    });
  }

  /** Focuses the remove button, the chip's only stop, so a host can hand the focus to a chip; a click on the text leaves the focus alone. */
  override focus(options?: FocusOptions): void {
    this.#button.focus(options);
  }

  get #button(): HTMLButtonElement {
    return this.shadowRoot?.querySelector(
      '[part="remove"]',
    ) as HTMLButtonElement;
  }

  protected override update(name: string): void {
    if (name === "remove-label") this.#syncLabel();
  }

  #syncLabel() {
    const label = this.getAttribute("remove-label");
    if (label) this.#button.setAttribute("aria-label", label);
    else this.#button.removeAttribute("aria-label");
  }
}

defineElement("swell-chip", SwellChip);

declare global {
  interface HTMLElementTagNameMap {
    "swell-chip": SwellChip;
  }
}
