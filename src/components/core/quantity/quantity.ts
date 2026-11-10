import { defineElement, upgradeProperty } from "../../../runtime/define.ts";
import { SwellShadowElement, syncTabStop } from "../../../runtime/element.ts";
import styles from "./quantity.css?inline";

const icon = (paths: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;

/** The element is the spinbutton, so screen readers take the count as its value; − and + are for the pointer. */
const TEMPLATE = `<span class="step" data-step="-1" aria-hidden="true">${icon('<path d="M5 12h14"/>')}</span><span class="count" aria-hidden="true"></span><span class="step" data-step="1" aria-hidden="true">${icon('<path d="M5 12h14"/><path d="M12 5v14"/>')}</span>`;

/** A whole number written in an attribute, or `undefined`. */
function whole(text: string | null): number | undefined {
  if (text === null || text.trim() === "") return undefined;
  const number = Number(text);
  return Number.isInteger(number) ? number : undefined;
}

/**
 * A quantity: a count the shopper changes with − and +, such as the quantity of a cart line or of a product before it goes into the cart.
 * It is a spinbutton with one tab stop: the up and down arrows change the count by `step`, and Home and End move it to `min` and `max`.
 * Name it with `aria-label`, such as `Quantity, House Blend`, or with `aria-labelledby`. It holds the count and takes part in its form.
 * While the cart updates, set `busy` rather than `disabled`: a disabled quantity leaves the tab order, so disabling the focused one drops the focus to the page.
 *
 * @tag swell-quantity
 * @attr {number} value - The starting count, a whole number; `min` by default. A count outside the limits is clamped, and a count the user or a script set stays at the limit that clamped it.
 * @attr {number} min - The least count, a whole number; 1 by default.
 * @attr {number} max - The greatest count, a whole number; no limit by default. A `max` below `min` counts as `min`.
 * @attr {number} step - How much each step changes the count, a whole number above 0; 1 by default.
 * @attr {string} name - The name sent with the form.
 * @attr {"xsmall" | "small" | "medium" | "large" | "xlarge"} size - How large the quantity is: it shares a height with buttons and fields of its size; `medium` by default. A cart line takes `xsmall`.
 * @attr {boolean} disabled - Removes the quantity from the tab order and ignores steps.
 * @attr {boolean} busy - The quantity waits, such as while the cart updates: it keeps the focus, its count and its tab stop, ignores steps, fades and tells screen readers it is busy; a script can still set its count.
 * @fires input - The user changed the count.
 * @fires change - The user changed the count, after `input`.
 */
export class SwellQuantity extends SwellShadowElement {
  static override styles = styles;
  static override template = TEMPLATE;
  static formAssociated = true;
  static override observedAttributes = [
    ...SwellShadowElement.observedAttributes,
    "value",
    "min",
    "max",
    "step",
    "disabled",
    "busy",
  ];

  /** The count the user or a script set; without one, the `value` attribute holds it. */
  #count: number | undefined;
  #formDisabled = false;

  constructor() {
    super();
    this.shadowRoot?.addEventListener("click", (event) => {
      const step = (event.target as Element).closest("[data-step]");
      if (step)
        this.#change(
          this.value + Number(step.getAttribute("data-step")) * this.#step,
        );
    });
    this.addEventListener("keydown", this.#onKeyDown);
  }

  /** The count now. */
  get value(): number {
    return this.#clamp(
      this.#count ?? whole(this.getAttribute("value")) ?? this.#min,
    );
  }

  set value(value: number) {
    const count = whole(String(value));
    if (count === undefined) return;
    this.#count = count;
    this.#sync();
  }

  get name(): string {
    return this.getAttribute("name") ?? "";
  }

  set name(value: string) {
    this.setAttribute("name", value);
  }

  get disabled(): boolean {
    return this.hasAttribute("disabled");
  }

  set disabled(value: boolean) {
    this.toggleAttribute("disabled", Boolean(value));
  }

  get busy(): boolean {
    return this.hasAttribute("busy");
  }

  set busy(value: boolean) {
    this.toggleAttribute("busy", Boolean(value));
  }

  get form(): HTMLFormElement | null {
    return this.internals.form;
  }

  override connectedCallback(): void {
    for (const name of ["value", "name", "disabled", "busy"])
      upgradeProperty(this, name);
    if (!this.hasAttribute("role")) this.setAttribute("role", "spinbutton");
    this.#sync();
    super.connectedCallback();
  }

  formResetCallback(): void {
    this.#count = undefined;
    this.#sync();
  }

  formDisabledCallback(disabled: boolean): void {
    this.#formDisabled = disabled;
    this.#sync();
  }

  formStateRestoreCallback(state: unknown): void {
    const count = typeof state === "string" ? whole(state) : undefined;
    if (count === undefined) return;
    this.#count = count;
    this.#sync();
  }

  protected override update(): void {
    this.#sync();
  }

  get #min(): number {
    return whole(this.getAttribute("min")) ?? 1;
  }

  get #max(): number {
    const max = whole(this.getAttribute("max"));
    return max === undefined ? Infinity : Math.max(max, this.#min);
  }

  get #step(): number {
    const step = whole(this.getAttribute("step"));
    return step !== undefined && step > 0 ? step : 1;
  }

  get #inactive(): boolean {
    return this.disabled || this.#formDisabled;
  }

  #clamp(count: number): number {
    return Math.min(Math.max(count, this.#min), this.#max);
  }

  #onKeyDown = (event: KeyboardEvent) => {
    if (event.target !== this || event.defaultPrevented || this.#inactive)
      return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    let next: number;
    switch (event.key) {
      case "ArrowUp":
        next = this.value + this.#step;
        break;
      case "ArrowDown":
        next = this.value - this.#step;
        break;
      case "Home":
        next = this.#min;
        break;
      case "End":
        next = this.#max;
        break;
      default:
        return;
    }
    event.preventDefault();
    if (Number.isFinite(next)) this.#change(next);
  };

  /** A step by the user: it fires `input` and `change` when the count moves. */
  #change(next: number) {
    if (this.#inactive || this.busy) return;
    const count = this.#clamp(next);
    if (count === this.value) return;
    this.#count = count;
    this.#sync();
    this.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    this.dispatchEvent(new Event("change", { bubbles: true }));
  }

  #sync() {
    // A count the user or a script set stays at the limit that clamped it, as a native range does.
    if (this.#count !== undefined) this.#count = this.#clamp(this.#count);
    const value = this.value;
    const min = this.#min;
    const max = this.#max;
    this.setAttribute("aria-valuenow", String(value));
    this.setAttribute("aria-valuemin", String(min));
    if (Number.isFinite(max)) this.setAttribute("aria-valuemax", String(max));
    else this.removeAttribute("aria-valuemax");
    const root = this.shadowRoot;
    const count = root?.querySelector(".count");
    if (count) count.textContent = String(value);
    for (const step of root?.querySelectorAll("[data-step]") ?? [])
      step.classList.toggle(
        "limit",
        step.getAttribute("data-step") === "1" ? value >= max : value <= min,
      );
    this.internals.setFormValue(String(value), String(value));
    this.#syncInactive();
  }

  /** An inactive quantity leaves the tab order; a busy one keeps it. */
  #syncInactive() {
    if (this.busy) this.setAttribute("aria-busy", "true");
    else this.removeAttribute("aria-busy");
    if (this.#inactive) this.setAttribute("aria-disabled", "true");
    else this.removeAttribute("aria-disabled");
    syncTabStop(this, !this.#inactive);
  }
}

defineElement("swell-quantity", SwellQuantity);

declare global {
  interface HTMLElementTagNameMap {
    "swell-quantity": SwellQuantity;
  }
}
