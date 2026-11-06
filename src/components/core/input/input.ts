import { defineElement, upgradeProperty } from "../../../runtime/define.ts";
import { SwellFieldElement } from "../../../runtime/element.ts";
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
  #hint: HTMLElement | undefined;
  #error: HTMLElement | undefined;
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

  override focus(options?: FocusOptions): void {
    this.#input?.focus(options);
  }

  override connectedCallback(): void {
    upgradeProperty(this, "value");
    super.connectedCallback();
  }

  protected override render(): void {
    const id = `swell-input-${++count}`;
    const box = document.createElement("div");
    box.className = "swell-input-box";
    this.#label = document.createElement("label");
    this.#label.className = "swell-input-label";
    this.#label.htmlFor = id;
    this.#input = document.createElement("input");
    this.#input.className = "swell-input-control";
    this.#input.id = id;
    this.#hint = document.createElement("div");
    this.#hint.className = "swell-input-hint";
    this.#hint.id = `${id}-hint`;
    this.#error = document.createElement("div");
    this.#error.className = "swell-input-error";
    this.#error.id = `${id}-error`;
    box.append(this.#label, this.#input);
    this.replaceChildren(box, this.#hint, this.#error);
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
    } else this.#describe();
  }

  #describe() {
    const input = this.#input as HTMLInputElement;
    const hint = this.#hint as HTMLElement;
    const error = this.#error as HTMLElement;
    const invalid = this.hasAttribute("invalid");
    hint.textContent = this.getAttribute("hint") ?? "";
    hint.hidden = !hint.textContent;
    error.textContent = this.getAttribute("error") ?? "";
    error.hidden = !invalid || !error.textContent;
    if (invalid) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
    const described = [hint.hidden ? "" : hint.id, error.hidden ? "" : error.id]
      .filter(Boolean)
      .join(" ");
    if (described) input.setAttribute("aria-describedby", described);
    else input.removeAttribute("aria-describedby");
  }
}

defineElement("swell-input", SwellInput);

declare global {
  interface HTMLElementTagNameMap {
    "swell-input": SwellInput;
  }
}
