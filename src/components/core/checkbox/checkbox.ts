import { defineElement, upgradeProperty } from "../../../runtime/define.ts";
import {
  createDescription,
  describe,
  nameControl,
  type Description,
} from "../../../runtime/description.ts";
import { SwellFieldElement } from "../../../runtime/element.ts";
import styles from "./checkbox.css?inline";

const PASSED = ["name", "value"];
const FLAGS = ["disabled", "required"];
const OWN = ["label", "hint", "error", "invalid", "checked", "aria-label"];

const CHECK = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3.5 8.5 3 3 6-7"/></svg>`;

let count = 0;

/**
 * A checkbox: a native checkbox with its label, hint and error, rendered into light DOM.
 *
 * @tag swell-checkbox
 * @attr {string} label - The label beside the box. Without it, such as in a table's cell, the checkbox takes its name from its own `aria-label`.
 * @attr {string} hint - Help text under the checkbox.
 * @attr {string} error - The error shown while the checkbox is invalid.
 * @attr {boolean} invalid - Marks the checkbox invalid and shows the error.
 * @attr {boolean} checked - The default state.
 * @attr {string} value - The value sent with the form; `on` by default.
 * @attr {boolean} disabled - Disables the checkbox.
 * @attr {boolean} required - Makes the checkbox required.
 * @attr {string} name - The name sent with the form.
 * @attr {"xsmall" | "small" | "medium" | "large" | "xlarge"} size - How large the checkbox is: the label takes the text of the size and the box grows with it; `medium` by default. The target stays at least 24px.
 * @fires change - The user checks or unchecks the box; it bubbles from the native input.
 */
export class SwellCheckbox extends SwellFieldElement {
  static override labelPosition = false;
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
  #pending: boolean | undefined;

  /** Whether the box is checked now. */
  get checked(): boolean {
    return this.#input
      ? this.#input.checked
      : (this.#pending ?? this.hasAttribute("checked"));
  }

  set checked(value: boolean) {
    if (this.#input) this.#input.checked = Boolean(value);
    else this.#pending = Boolean(value);
  }

  /** The value sent with the form. */
  get value(): string {
    return this.getAttribute("value") ?? "on";
  }

  set value(value: string) {
    this.setAttribute("value", value);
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
      "checked",
      "value",
      "disabled",
      "required",
      "invalid",
      "name",
    ])
      upgradeProperty(this, name);
    super.connectedCallback();
  }

  // Classes and ids start with the tag, so an element that extends the checkbox, such as the switch, takes its stylesheet with its own tag.
  protected override render(): void {
    const tag = this.localName;
    const cloned = this.querySelector<HTMLInputElement>(`.${tag}-control`);
    if (cloned && cloned.checked !== cloned.defaultChecked)
      this.#pending ??= cloned.checked;
    const id = `${tag}-${++count}`;
    const row = document.createElement("div");
    row.className = `${tag}-row`;
    const target = document.createElement("span");
    target.className = `${tag}-target`;
    this.#input = document.createElement("input");
    this.#input.type = "checkbox";
    this.#input.className = `${tag}-control`;
    this.#input.id = id;
    const box = document.createElement("span");
    box.className = `${tag}-box`;
    box.setAttribute("aria-hidden", "true");
    box.innerHTML = CHECK;
    this.#label = document.createElement("label");
    this.#label.className = `${tag}-label`;
    this.#label.htmlFor = id;
    this.#description = createDescription(tag, id);
    target.append(this.#input, box);
    row.append(target, this.#label);
    this.replaceChildren(row, this.#description.hint, this.#description.error);
    for (const name of [...OWN, ...PASSED, ...FLAGS]) this.#sync(name);
    if (this.#pending !== undefined) {
      this.#input.checked = this.#pending;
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
    } else if (name === "checked") input.defaultChecked = value !== null;
    else if (name === "label") {
      (this.#label as HTMLLabelElement).textContent = value ?? "";
      if (this.hasAttribute("aria-label")) nameControl(this, input);
    } else if (name === "aria-label") nameControl(this, input);
    else describe(this, input, this.#description as Description);
  }
}

defineElement("swell-checkbox", SwellCheckbox);

declare global {
  interface HTMLElementTagNameMap {
    "swell-checkbox": SwellCheckbox;
  }
}
