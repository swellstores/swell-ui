import { resolveSetting } from "../../../runtime/config.ts";
import { defineElement, upgradeProperty } from "../../../runtime/define.ts";
import {
  createDescription,
  describe,
  type Description,
} from "../../../runtime/description.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import { radioGroup, SwellRadioOption } from "./radio-option.ts";
import styles from "./radio.css?inline";

const TEMPLATE = `
  <div class="group" role="radiogroup">
    <div class="label" id="label" hidden></div>
    <div class="options"><span class="marker" aria-hidden="true" hidden></span><slot></slot></div>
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
 * @attr {string} label - The question. Without it, the group takes its name from its own `aria-label`.
 * @attr {string} hint - Help text under the options.
 * @attr {string} error - The error shown while the group is invalid.
 * @attr {boolean} invalid - Marks the group invalid and shows the error.
 * @attr {string} name - The name sent with the form.
 * @attr {string} value - The value of the option chosen by default.
 * @attr {boolean} required - The form can't be sent until an option is chosen.
 * @attr {boolean} disabled - Disables every option.
 * @attr {"xsmall" | "small" | "medium" | "large" | "xlarge"} size - How large the options are: their text, circle and padding follow the text of the size, and a segmented track takes the height of a control; `medium` by default.
 * @attr {"start" | "end"} indicator-position - Where the circle sits in the row of each option; the `radio.indicator.position` setting gives the default. A segmented group draws no circle.
 * @attr {"plain" | "outline" | "segmented" | "button"} appearance - How the options are drawn: the circle and the label, each option in a frame, the options sharing a track like a switch, or each option as a button in equal columns. `segmented` suits two or three short options, `button` short options such as languages or sizes; both are set with this attribute only. The `radio.appearance` setting gives the default.
 * @fires input - The user chose another option.
 * @fires change - The user chose another option, after `input`. Events of fields in the options' details bubble through the group too: the group's own have it as their `target`.
 * @cssstate plain - The options are drawn plain.
 * @cssstate outline - Each option is drawn in a frame.
 * @cssstate segmented - The options share a track.
 * @cssstate button - Each option is drawn as a button.
 * @cssstate fit - A segmented group is as wide as its widest option needs, as the `radio.segmented.width` setting says.
 */
export class SwellRadio extends SwellShadowElement {
  static override group = "radio";
  static override appearance = "radio";
  static override appearances = ["segmented", "button"];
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
    "aria-label",
    "indicator-position",
  ];

  #group: HTMLElement;
  #label: HTMLElement;
  #slot: HTMLSlotElement;
  #marker: HTMLElement;
  #description: Description;
  /** The choice made since the last reset, or `undefined` to follow the `value` attribute. */
  #chosen: string | undefined;
  /** The option Space was pressed on; it is chosen when Space is released. */
  #pressed: SwellRadioOption | undefined;

  constructor() {
    super();
    const root = this.shadowRoot as ShadowRoot;
    this.#group = root.querySelector(".group") as HTMLElement;
    this.#label = root.querySelector(".label") as HTMLElement;
    this.#slot = root.querySelector("slot") as HTMLSlotElement;
    this.#marker = root.querySelector(".marker") as HTMLElement;
    this.#description = createDescription("swell-radio", "group");
    this.#group.append(this.#description.hint, this.#description.error);
    this.#slot.addEventListener("slotchange", () => this.#sync());
    radioGroup.link(this, {
      choose: (option) => this.#choose(option),
      refresh: () => this.#sync(),
    });
    this.addEventListener("keydown", this.#onKeyDown);
    this.addEventListener("keyup", this.#onKeyUp);
  }

  /** The value of the chosen option. */
  get value(): string {
    return this.#choice ?? "";
  }

  set value(value: string) {
    this.#chosen = String(value);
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
    this.#chosen = undefined;
    this.#sync();
  }

  formDisabledCallback(): void {
    this.#sync();
  }

  formStateRestoreCallback(state: unknown): void {
    if (typeof state !== "string") return;
    this.#chosen = state;
    this.#sync();
  }

  protected override extraStates(): string[] {
    return resolveSetting("radio.segmented", "width") === "fit" ? ["fit"] : [];
  }

  protected override update(): void {
    this.#sync();
  }

  /** The chosen value, or `null` when nothing is chosen; an option whose value is empty is a choice of its own. */
  get #choice(): string | null {
    return this.#chosen ?? this.getAttribute("value");
  }

  get #inactive(): boolean {
    return this.matches(":disabled");
  }

  /** The option that holds the group's Tab stop: the chosen one, else the first enabled one; none while the group is disabled. */
  #stop(options: SwellRadioOption[]): SwellRadioOption | undefined {
    if (this.#inactive) return undefined;
    const choice = this.#choice;
    const chosen =
      choice === null
        ? undefined
        : options.find((option) => option.value === choice && !option.disabled);
    return chosen ?? options.find((option) => !option.disabled);
  }

  /** Focuses the group's Tab stop, as a Tab into the group does. */
  override focus(options?: FocusOptions): void {
    this.#stop(this.#options())?.focus(options);
  }

  #options(): SwellRadioOption[] {
    return this.#slot
      .assignedElements()
      .filter(
        (element): element is SwellRadioOption =>
          element instanceof SwellRadioOption && !element.hidden,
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
    if (this.#inactive || option.disabled || option.value === this.#choice)
      return;
    this.#chosen = option.value;
    this.#sync();
    this.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    this.dispatchEvent(new Event("change", { bubbles: true }));
  }

  #sync() {
    const options = this.#options();
    const choice = this.#choice;
    const inactive = this.#inactive;
    const invalid = this.invalid;
    const chosen =
      choice === null
        ? undefined
        : options.find((option) => option.value === choice);
    const sent = chosen && !chosen.disabled && !inactive ? chosen : undefined;
    const stop = this.#stop(options);
    options.forEach((option, index) =>
      radioGroup.sync(option, {
        checked: option === chosen,
        tabbable: option === stop,
        disabled: inactive || option.disabled,
        invalid,
        position: index + 1,
        size: options.length,
      }),
    );
    this.internals.setFormValue(sent ? choice : null, choice);
    if (this.required && !sent)
      this.internals.setValidity(
        { valueMissing: true },
        requiredMessage(),
        options.find((option) => !option.disabled),
      );
    else this.internals.setValidity({});
    this.#syncLabel(inactive);
    this.#place();
  }

  /**
   * Tells the marker of a segmented group which of its equal segments is checked; CSS places it from that,
   * so it follows every resize without measuring. It stays hidden while nothing is checked.
   */
  #place() {
    const options = this.#options();
    const index = options.findIndex((option) => option.checked);
    this.#marker.hidden = index < 0;
    this.#marker.classList.toggle("faded", Boolean(options[index]?.disabled));
    this.#marker.style.setProperty(
      "--marker-index",
      String(Math.max(index, 0)),
    );
    this.#marker.style.setProperty(
      "--marker-count",
      String(Math.max(options.length, 1)),
    );
  }

  #syncLabel(inactive: boolean) {
    const label = this.getAttribute("label") ?? "";
    this.#label.textContent = label;
    this.#label.hidden = !label;
    const name = this.getAttribute("aria-label");
    if (label) this.#group.setAttribute("aria-labelledby", "label");
    else this.#group.removeAttribute("aria-labelledby");
    if (!label && name) this.#group.setAttribute("aria-label", name);
    else this.#group.removeAttribute("aria-label");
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
