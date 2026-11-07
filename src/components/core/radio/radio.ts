import { defineElement, upgradeProperty } from "../../../runtime/define.ts";
import {
  createDescription,
  describe,
  type Description,
} from "../../../runtime/description.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import { linkGroup, SwellRadioOption, syncOption } from "./radio-option.ts";
import styles from "./radio.css?inline";

const TEMPLATE = `
  <div class="group" role="radiogroup">
    <div class="label" id="label" hidden></div>
    <div class="options"><slot></slot></div>
  </div>`;

let message: string | undefined;

/** The browser's own message for a required radio without a choice, in the browser's language. */
function requiredMessage(): string {
  if (message === undefined) {
    const form = document.createElement("form");
    const probe = document.createElement("input");
    probe.type = "radio";
    probe.name = "probe";
    probe.required = true;
    form.append(probe);
    message = probe.validationMessage;
  }
  return message;
}

/**
 * A radio group: a question with one answer, chosen from its `<swell-radio-option>` children.
 * It holds the choice and takes part in its form.
 *
 * @tag swell-radio
 * @slot - The options, `<swell-radio-option>` elements.
 * @attr {string} label - The question.
 * @attr {string} hint - Help text under the options.
 * @attr {string} error - The error shown while the group is invalid.
 * @attr {boolean} invalid - Marks the group invalid and shows the error.
 * @attr {string} name - The name sent with the form.
 * @attr {string} value - The value of the option chosen by default.
 * @attr {boolean} required - The form can't be sent until an option is chosen.
 * @attr {boolean} disabled - Disables every option.
 * @attr {"plain" | "outline"} appearance - How the options are drawn: the circle and the label, or each option in a frame; the `radio.appearance` setting by default.
 * @fires input - The user chose another option.
 * @fires change - The user chose another option, after `input`.
 * @cssstate plain - The options are drawn plain.
 * @cssstate outline - Each option is drawn in a frame.
 */
export class SwellRadio extends SwellShadowElement {
  static override group = "radio";
  static override appearance = "radio";
  static override styles = styles;
  static override template = TEMPLATE;
  static formAssociated = true;
  static override observedAttributes = [
    ...SwellShadowElement.observedAttributes,
    "label",
    "hint",
    "error",
    "invalid",
    "name",
    "value",
    "required",
    "disabled",
  ];

  #group: HTMLElement;
  #label: HTMLElement;
  #slot: HTMLSlotElement;
  #description: Description;
  /** The choice made since the last reset; the `value` attribute while there is none. */
  #value: string | null = null;
  /** The option Space was pressed on; it is chosen when Space is released. */
  #pressed: SwellRadioOption | undefined;

  constructor() {
    super();
    const root = this.shadowRoot as ShadowRoot;
    this.#group = root.querySelector(".group") as HTMLElement;
    this.#label = root.querySelector(".label") as HTMLElement;
    this.#slot = root.querySelector("slot") as HTMLSlotElement;
    this.#description = createDescription("swell-radio", "group");
    this.#group.append(this.#description.hint, this.#description.error);
    this.#slot.addEventListener("slotchange", () => this.#sync());
    linkGroup(this, {
      choose: (option) => this.#choose(option),
      refresh: () => this.#sync(),
    });
    this.addEventListener("keydown", this.#onKeyDown);
    this.addEventListener("keyup", this.#onKeyUp);
  }

  /** The value of the chosen option. */
  get value(): string {
    return this.#value ?? this.getAttribute("value") ?? "";
  }

  set value(value: string) {
    this.#value = String(value);
    this.#sync();
  }

  get name(): string {
    return this.getAttribute("name") ?? "";
  }

  set name(value: string) {
    this.setAttribute("name", value);
  }

  get required(): boolean {
    return this.hasAttribute("required");
  }

  set required(value: boolean) {
    this.toggleAttribute("required", Boolean(value));
  }

  get disabled(): boolean {
    return this.hasAttribute("disabled");
  }

  set disabled(value: boolean) {
    this.toggleAttribute("disabled", Boolean(value));
  }

  get invalid(): boolean {
    return this.hasAttribute("invalid");
  }

  set invalid(value: boolean) {
    this.toggleAttribute("invalid", Boolean(value));
  }

  get form(): HTMLFormElement | null {
    return this.internals.form;
  }

  get validity(): ValidityState {
    return this.internals.validity;
  }

  get validationMessage(): string {
    return this.internals.validationMessage;
  }

  get willValidate(): boolean {
    return this.internals.willValidate;
  }

  checkValidity(): boolean {
    return this.internals.checkValidity();
  }

  reportValidity(): boolean {
    return this.internals.reportValidity();
  }

  override connectedCallback(): void {
    for (const name of ["value", "name", "required", "disabled", "invalid"])
      upgradeProperty(this, name);
    super.connectedCallback();
    this.#sync();
  }

  formResetCallback(): void {
    this.#value = null;
    this.#sync();
  }

  formDisabledCallback(): void {
    this.#sync();
  }

  formStateRestoreCallback(state: unknown): void {
    if (typeof state !== "string") return;
    this.#value = state;
    this.#sync();
  }

  protected override update(): void {
    this.#sync();
  }

  get #inactive(): boolean {
    return this.matches(":disabled");
  }

  #options(): SwellRadioOption[] {
    return this.#slot
      .assignedElements()
      .filter(
        (element): element is SwellRadioOption =>
          element instanceof SwellRadioOption,
      );
  }

  /** The option a key event came from, when it is one of this group's own options; keys from its details have their own targets. */
  #own(event: KeyboardEvent): SwellRadioOption | undefined {
    const option = event.target;
    return option instanceof SwellRadioOption && option.parentElement === this
      ? option
      : undefined;
  }

  /** How far an arrow key moves through the options; left and right follow the text direction. */
  #step(key: string): number {
    const forward = getComputedStyle(this).direction === "rtl" ? -1 : 1;
    if (key === "ArrowDown") return 1;
    if (key === "ArrowUp") return -1;
    if (key === "ArrowRight") return forward;
    if (key === "ArrowLeft") return -forward;
    return 0;
  }

  #onKeyDown = (event: KeyboardEvent) => {
    const option = this.#own(event);
    if (!option) return;
    if (event.key === " ") {
      event.preventDefault();
      this.#pressed = option;
      return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const step = this.#step(event.key);
    if (!step) return;
    event.preventDefault();
    const enabled = this.#options().filter((each) => !each.disabled);
    const index = enabled.indexOf(option);
    const next = enabled[(index + step + enabled.length) % enabled.length];
    if (!next) return;
    this.#choose(next);
    next.focus();
  };

  #onKeyUp = (event: KeyboardEvent) => {
    if (event.key !== " " || !this.#pressed) return;
    const option = this.#pressed;
    this.#pressed = undefined;
    if (this.#own(event) === option) this.#choose(option);
  };

  #choose(option: SwellRadioOption) {
    if (this.#inactive || option.disabled || option.value === this.value)
      return;
    this.#value = option.value;
    this.#sync();
    this.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    this.dispatchEvent(new Event("change", { bubbles: true }));
  }

  #sync() {
    const options = this.#options();
    const value = this.value;
    const inactive = this.#inactive;
    const invalid = this.invalid;
    const chosen = options.find((option) => option.value === value);
    const sent = chosen && !chosen.disabled && !inactive ? chosen : undefined;
    const stop = inactive
      ? undefined
      : (sent ?? options.find((option) => !option.disabled));
    options.forEach((option, index) =>
      syncOption(option, {
        checked: option === chosen,
        tabbable: option === stop,
        disabled: inactive || option.disabled,
        invalid,
        position: index + 1,
        size: options.length,
      }),
    );
    this.internals.setFormValue(sent ? value : null, value);
    if (this.required && !sent)
      this.internals.setValidity(
        { valueMissing: true },
        requiredMessage(),
        options.find((option) => !option.disabled),
      );
    else this.internals.setValidity({});
    this.#syncLabel(inactive);
  }

  #syncLabel(inactive: boolean) {
    const label = this.getAttribute("label") ?? "";
    this.#label.textContent = label;
    this.#label.hidden = !label;
    if (label) this.#group.setAttribute("aria-labelledby", "label");
    else this.#group.removeAttribute("aria-labelledby");
    if (this.required) this.#group.setAttribute("aria-required", "true");
    else this.#group.removeAttribute("aria-required");
    if (inactive) this.#group.setAttribute("aria-disabled", "true");
    else this.#group.removeAttribute("aria-disabled");
    describe(this, this.#group, this.#description);
  }
}

defineElement("swell-radio", SwellRadio);

declare global {
  interface HTMLElementTagNameMap {
    "swell-radio": SwellRadio;
  }
}
