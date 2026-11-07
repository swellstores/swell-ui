import { defineElement, upgradeProperty } from "../../../runtime/define.ts";
import {
  createDescription,
  describe,
  type Description,
} from "../../../runtime/description.ts";
import { SwellFieldElement } from "../../../runtime/element.ts";
import { submitImplicitly } from "../../../runtime/form.ts";
import styles from "./input.css?inline";

const TYPES = ["text", "email", "tel", "password", "number", "search", "url"];
const PASSED = [
  "name",
  "autocomplete",
  "inputmode",
  "minlength",
  "maxlength",
  "pattern",
  "min",
  "max",
  "step",
];
const FLAGS = ["disabled", "readonly", "required"];
const OWN = [
  "label",
  "hint",
  "error",
  "invalid",
  "value",
  "type",
  "placeholder",
];

let count = 0;

/**
 * A text field: a native input with its label, hint and error, rendered into light DOM.
 *
 * @tag swell-input
 * @attr {string} label - The label of the field.
 * @attr {string} hint - Help text under the field.
 * @attr {string} error - The error shown while the field is invalid.
 * @attr {boolean} invalid - Marks the field invalid and shows the error.
 * @attr {string} value - The default value.
 * @attr {"text" | "email" | "tel" | "password" | "number" | "search" | "url"} type - The kind of value; `text` by default.
 * @attr {"outline" | "filled" | "underline"} appearance - How the field is drawn; the configured setting by default.
 * @attr {"small" | "medium" | "large"} size - How large the field is.
 * @attr {boolean} disabled - Disables the field.
 * @attr {boolean} readonly - Makes the field read-only.
 * @attr {boolean} required - Makes the field required.
 * @attr {string} name - The name sent with the form.
 * @attr {string} placeholder - Text shown while the field is empty.
 * @attr {string} autocomplete - The autofill hint of the native input.
 * @attr {string} inputmode - The virtual keyboard to show.
 * @attr {number} minlength - The shortest allowed value.
 * @attr {number} maxlength - The longest allowed value.
 * @attr {string} pattern - The pattern the value matches.
 * @attr {string} min - The smallest allowed value.
 * @attr {string} max - The largest allowed value.
 * @attr {string} step - The step between allowed values.
 * @fires input - The value changes as the user types; it bubbles from the native input.
 * @fires change - The user commits a new value; it bubbles from the native input.
 * @cssstate outline - The field has a border on all sides.
 * @cssstate filled - The field has a fill and a bottom border.
 * @cssstate underline - The field has a bottom border.
 * @cssstate above - The label sits above the field.
 * @cssstate floating - The label floats inside the field.
 */
export class SwellInput extends SwellFieldElement {
  static override appearance = "control.field";
  static override styles = styles;
  static override observedAttributes = [
    ...SwellFieldElement.observedAttributes,
    ...OWN,
    ...PASSED,
    ...FLAGS,
  ];

  #input: HTMLInputElement | undefined;
  #label: HTMLLabelElement | undefined;
  #description: Description | undefined;
  #pending: string | undefined;

  /** The current value of the field. */
  get value(): string {
    return this.#input
      ? this.#input.value
      : (this.#pending ?? this.getAttribute("value") ?? "");
  }

  set value(value: string) {
    if (this.#input) this.#input.value = String(value);
    else this.#pending = String(value);
  }

  get disabled(): boolean {
    return this.hasAttribute("disabled");
  }

  set disabled(value: boolean) {
    this.toggleAttribute("disabled", Boolean(value));
  }

  get required(): boolean {
    return this.hasAttribute("required");
  }

  set required(value: boolean) {
    this.toggleAttribute("required", Boolean(value));
  }

  get readOnly(): boolean {
    return this.hasAttribute("readonly");
  }

  set readOnly(value: boolean) {
    this.toggleAttribute("readonly", Boolean(value));
  }

  get invalid(): boolean {
    return this.hasAttribute("invalid");
  }

  set invalid(value: boolean) {
    this.toggleAttribute("invalid", Boolean(value));
  }

  get name(): string {
    return this.getAttribute("name") ?? "";
  }

  set name(value: string) {
    this.setAttribute("name", value);
  }

  override focus(options?: FocusOptions): void {
    this.#input?.focus(options);
  }

  override connectedCallback(): void {
    for (const name of [
      "value",
      "disabled",
      "required",
      "readOnly",
      "invalid",
      "name",
    ])
      upgradeProperty(this, name);
    super.connectedCallback();
  }

  protected override render(): void {
    const cloned = this.querySelector<HTMLInputElement>(".swell-input-control");
    if (cloned && cloned.value !== cloned.defaultValue)
      this.#pending ??= cloned.value;
    const id = `swell-input-${++count}`;
    const box = document.createElement("div");
    box.className = "swell-input-box";
    this.#label = document.createElement("label");
    this.#label.className = "swell-input-label";
    this.#label.htmlFor = id;
    this.#input = document.createElement("input");
    this.#input.className = "swell-input-control";
    this.#input.id = id;
    this.#input.addEventListener("keydown", (event) =>
      submitImplicitly(event, event.currentTarget as HTMLInputElement),
    );
    this.#description = createDescription("swell-input", id);
    box.append(this.#label, this.#input);
    this.replaceChildren(box, this.#description.hint, this.#description.error);
    for (const name of [...OWN, ...PASSED, ...FLAGS]) this.#sync(name);
    if (this.#pending !== undefined) {
      this.#input.value = this.#pending;
      this.#pending = undefined;
    }
  }

  protected override update(name: string): void {
    if (this.#input) this.#sync(name);
  }

  #sync(name: string) {
    const input = this.#input as HTMLInputElement;
    const value = this.getAttribute(name);
    if (FLAGS.includes(name)) input.toggleAttribute(name, value !== null);
    else if (PASSED.includes(name)) {
      if (value === null) input.removeAttribute(name);
      else input.setAttribute(name, value);
    } else if (name === "type")
      input.type = value && TYPES.includes(value) ? value : "text";
    else if (name === "value") input.defaultValue = value ?? "";
    else if (name === "placeholder") input.placeholder = value ?? " ";
    else if (name === "label") {
      (this.#label as HTMLLabelElement).textContent = value ?? "";
      (this.#label as HTMLLabelElement).hidden = !value;
    } else describe(this, input, this.#description as Description);
  }
}

defineElement("swell-input", SwellInput);

declare global {
  interface HTMLElementTagNameMap {
    "swell-input": SwellInput;
  }
}
