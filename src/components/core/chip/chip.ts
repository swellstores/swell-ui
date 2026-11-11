import { defineElement, upgradeProperty } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import styles from "./chip.css?inline";

/** WebKit leaves a native button out of the Tab order, so the remove button carries its own tab stop. */
const TEMPLATE = `<slot name="start"></slot><slot></slot><button type="button" part="remove" tabindex="0"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>`;

/**
 * A chip: a short value the shopper can remove, such as an applied discount code or gift card.
 * Its remove button fires `remove`; the host removes the chip and moves the focus, for example to the code field.
 * A disabled chip, by its own attribute or a disabled fieldset around it, keeps its value legible and fades its remove button, which takes neither the focus nor presses, so a host can lock a form while it is sent.
 *
 * @tag swell-chip
 * @slot - The value.
 * @slot start - An icon before the value, drawn 2px larger than the text.
 * @attr {"xsmall" | "small" | "medium" | "large" | "xlarge"} size - How large the chip is; `medium` by default. Its remove button is as high as the chip, at least 24px.
 * @attr {boolean} disabled - Disables the remove button.
 * @attr {string} remove-label - The name of the remove button in the host's language, such as `Remove WELCOME10`; every chip needs one.
 * @fires remove - The shopper pressed the remove button; it bubbles, and the chip stays in the page. A disabled chip fires none.
 * @csspart remove - The remove button.
 */
export class SwellChip extends SwellShadowElement {
  static override styles = styles;
  static override template = TEMPLATE;
  /** Form-associated, as a button is, so a disabled fieldset disables it. */
  static formAssociated = true;
  static override observedAttributes = [
    ...SwellShadowElement.observedAttributes,
    "disabled",
    "remove-label",
  ];

  constructor() {
    super();
    // The second click of a double click (`detail` 2) would remove the value twice; a click dispatched from script reaches a disabled button too.
    this.#button.addEventListener("click", (event) => {
      if (event.detail <= 1 && !this.matches(":disabled"))
        this.dispatchEvent(new Event("remove", { bubbles: true }));
    });
  }

  get disabled(): boolean {
    return this.hasAttribute("disabled");
  }

  set disabled(value: boolean) {
    this.toggleAttribute("disabled", Boolean(value));
  }

  override connectedCallback(): void {
    upgradeProperty(this, "disabled");
    super.connectedCallback();
  }

  formDisabledCallback(): void {
    this.#syncDisabled();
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
    if (name === "disabled") this.#syncDisabled();
  }

  /** The native button's own `disabled` takes it out of the tab order and stops its presses. */
  #syncDisabled() {
    this.#button.disabled = this.matches(":disabled");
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
