import { resolveSetting } from "../../../runtime/config.ts";
import { defineElement, upgradeProperty } from "../../../runtime/define.ts";
import {
  createDescription,
  describe,
  type Description,
} from "../../../runtime/description.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import { linkSelect, SwellSelectOption, syncOption } from "./select-option.ts";
import styles from "./select.css?inline";

const CHEVRON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>`;

const TEMPLATE = `
  <div class="box">
    <div class="label" id="label" hidden></div>
    <div class="field" role="combobox" tabindex="0" aria-haspopup="listbox" aria-controls="list" aria-expanded="false">
      <span class="value" hidden><span class="start" aria-hidden="true"></span><span class="text"></span></span>
      <span class="placeholder"></span>
      <span class="chevron" aria-hidden="true">${CHEVRON}</span>
    </div>
  </div>
  <div class="list" id="list" role="listbox" popover="auto"><slot></slot></div>`;

let message: string | undefined;

/** The browser's own message for a required select without a choice, in the browser's language. */
function requiredMessage(): string {
  if (message === undefined) {
    const form = document.createElement("form");
    const probe = document.createElement("select");
    probe.required = true;
    form.append(probe);
    message = probe.validationMessage;
  }
  return message;
}

/**
 * A select: a field that opens a list of its `<swell-select-option>` children and shows the chosen one.
 * It holds the choice and takes part in its form.
 *
 * @tag swell-select
 * @slot - The options, `<swell-select-option>` elements.
 * @attr {string} label - The label of the field. Without it, the select takes its name from its own `aria-label`.
 * @attr {string} hint - Help text under the field.
 * @attr {string} error - The error shown while the select is invalid.
 * @attr {boolean} invalid - Marks the select invalid and shows the error.
 * @attr {string} name - The name sent with the form.
 * @attr {string} value - The value of the option chosen by default.
 * @attr {string} placeholder - Text shown while nothing is chosen.
 * @attr {boolean} required - The form can't be sent until an option is chosen.
 * @attr {boolean} disabled - Disables the select.
 * @attr {"outline" | "filled" | "underline"} appearance - How the field is drawn; the configured setting by default.
 * @attr {"small" | "medium" | "large"} size - How large the field is.
 * @fires input - The user chose another option.
 * @fires change - The user chose another option, after `input`.
 * @cssstate outline - The field has a border on all sides.
 * @cssstate filled - The field has a fill and a bottom border.
 * @cssstate underline - The field has a bottom border.
 * @cssstate above - The label sits above the field.
 * @cssstate floating - The label floats inside the field.
 * @cssstate empty - Nothing is chosen.
 * @cssstate open - The list is open.
 */
export class SwellSelect extends SwellShadowElement {
  static override group = "select";
  static override appearance = "control.field";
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
    "placeholder",
    "required",
    "disabled",
    "aria-label",
  ];

  #label: HTMLElement;
  #field: HTMLElement;
  #value: HTMLElement;
  #start: HTMLElement;
  #text: HTMLElement;
  #placeholder: HTMLElement;
  #list: HTMLElement;
  #slot: HTMLSlotElement;
  #description: Description;
  /** The choice made since the last reset, or `undefined` to follow the `value` attribute. */
  #chosen: string | undefined;
  #empty = true;
  #open = false;

  constructor() {
    super();
    const root = this.shadowRoot as ShadowRoot;
    const find = (name: string) =>
      root.querySelector(`.${name}`) as HTMLElement;
    this.#label = find("label");
    this.#field = find("field");
    this.#value = find("value");
    this.#start = find("start");
    this.#text = find("text");
    this.#placeholder = find("placeholder");
    this.#list = find("list");
    this.#slot = root.querySelector("slot") as HTMLSlotElement;
    this.#description = createDescription("swell-select", "field");
    find("box").after(this.#description.hint, this.#description.error);
    this.#slot.addEventListener("slotchange", () => this.#sync());
    this.#field.addEventListener("click", () => this.#toggle());
    this.#list.addEventListener("toggle", (event) =>
      this.#syncOpen(event.newState === "open"),
    );
    linkSelect(this, {
      choose: (option) => this.#choose(option),
      refresh: () => this.#sync(),
    });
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

  override focus(options?: FocusOptions): void {
    this.#field.focus(options);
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

  protected override update(): void {
    this.#sync();
  }

  protected override extraStates(): string[] {
    const position = resolveSetting("control.field.label", "position");
    return [
      ...(position ? [position] : []),
      ...(this.#empty ? ["empty"] : []),
      ...(this.#open ? ["open"] : []),
    ];
  }

  /** The chosen value, or `null` when nothing is chosen; an option whose value is empty is a choice of its own. */
  get #choice(): string | null {
    return this.#chosen ?? this.getAttribute("value");
  }

  get #inactive(): boolean {
    return this.matches(":disabled");
  }

  #options(): SwellSelectOption[] {
    return this.#slot
      .assignedElements()
      .filter(
        (element): element is SwellSelectOption =>
          element instanceof SwellSelectOption,
      );
  }

  #toggle() {
    if (this.#open) this.#list.hidePopover();
    else if (!this.#inactive) this.#list.showPopover();
  }

  #syncOpen(open: boolean) {
    this.#open = open;
    this.#field.setAttribute("aria-expanded", String(open));
    this.updateStates();
  }

  #choose(option: SwellSelectOption) {
    if (this.#inactive || option.disabled) return;
    if (this.#open) this.#list.hidePopover();
    this.#field.focus();
    if (option.value === this.#choice) return;
    this.#chosen = option.value;
    this.#sync();
    this.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    this.dispatchEvent(new Event("change", { bubbles: true }));
  }

  #sync() {
    const options = this.#options();
    const choice = this.#choice;
    const inactive = this.#inactive;
    const chosen =
      choice === null
        ? undefined
        : options.find((option) => option.value === choice);
    for (const option of options)
      syncOption(option, {
        selected: option === chosen,
        disabled: option.disabled,
      });
    const sent = chosen && !chosen.disabled && !inactive ? chosen : undefined;
    this.internals.setFormValue(sent ? choice : null, choice);
    if (this.required && !sent)
      this.internals.setValidity(
        { valueMissing: true },
        requiredMessage(),
        this.#field,
      );
    else this.internals.setValidity({});
    this.#syncField(chosen, inactive);
  }

  #syncField(chosen: SwellSelectOption | undefined, inactive: boolean) {
    this.#value.hidden = !chosen;
    this.#placeholder.hidden = Boolean(chosen);
    this.#text.textContent = chosen?.label ?? "";
    this.#start.replaceChildren(
      ...[...(chosen?.querySelectorAll(":scope > [slot=start]") ?? [])].map(
        (node) => {
          const copy = node.cloneNode(true) as Element;
          copy.removeAttribute("slot");
          return copy;
        },
      ),
    );
    this.#placeholder.textContent = this.getAttribute("placeholder") ?? "";
    const label = this.getAttribute("label") ?? "";
    const name = this.getAttribute("aria-label");
    this.#label.textContent = label;
    this.#label.hidden = !label;
    for (const element of [this.#field, this.#list]) {
      if (label) element.setAttribute("aria-labelledby", "label");
      else element.removeAttribute("aria-labelledby");
      if (!label && name) element.setAttribute("aria-label", name);
      else element.removeAttribute("aria-label");
    }
    if (this.required) this.#field.setAttribute("aria-required", "true");
    else this.#field.removeAttribute("aria-required");
    if (inactive) {
      this.#field.setAttribute("aria-disabled", "true");
      this.#field.removeAttribute("tabindex");
      if (this.#open) this.#list.hidePopover();
    } else {
      this.#field.removeAttribute("aria-disabled");
      this.#field.tabIndex = 0;
    }
    describe(this, this.#field, this.#description);
    this.#empty = !chosen;
    this.updateStates();
  }
}

defineElement("swell-select", SwellSelect);

declare global {
  interface HTMLElementTagNameMap {
    "swell-select": SwellSelect;
  }
}
