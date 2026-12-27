import { defineElement } from "../../../runtime/define.ts";
import { onFormReset, submitImplicitly } from "../../../runtime/form.ts";
import { SwellTextFieldElement } from "../../../runtime/text-field.ts";
import styles from "./input.css?inline";

/** The types with the browser's own picker, which shows its own "mm/dd/yyyy" while the field is empty. */
const PICKERS = ["date", "time", "datetime-local", "month"];
const TYPES = [
  "text",
  "email",
  "tel",
  "password",
  "number",
  "search",
  "url",
  ...PICKERS,
];
const PASSED = [
  "name",
  "autocomplete",
  "inputmode",
  "minlength",
  "maxlength",
  "min",
  "max",
  "step",
];
/** Attributes the input sets on its native control itself. */
const OWN = ["type", "pattern"];
/** The value of a month, such as `2026-12`. */
const MONTH = "\\d{4}-(0[1-9]|1[0-2])";

/**
 * A text field: a native input with its label, hint and error, rendered into light DOM.
 *
 * @tag swell-input
 * @attr {string} label - The label of the field. Without it, such as in a table's cell, the field takes its name from its own `aria-label`.
 * @attr {string} optional - A marker after the label, such as `(optional)`, in the host's language; it joins the field's name.
 * @attr {string} hint - Help text under the field.
 * @attr {string} error - The error shown while the field is invalid.
 * @attr {boolean} invalid - Marks the field invalid and shows the error.
 * @attr {string} value - The default value.
 * @attr {"text" | "email" | "tel" | "password" | "number" | "search" | "url" | "date" | "time" | "datetime-local" | "month"} type - The kind of value; `text` by default. The last four open the browser's own picker and show the date as the reader writes it, while `value`, `min` and `max` are always `2026-12-28`, `14:30`, `2026-12-28T14:30` and `2026-12`. Where the browser has no month picker, as Firefox and Safari on a computer, a month is typed as `2026-12` and `min` and `max` don't count.
 * @attr {"outline" | "filled" | "underline"} appearance - How the field is drawn; the configured setting by default.
 * @attr {"xsmall" | "small" | "medium" | "large" | "xlarge"} size - How large the field is; `medium` by default. At `xsmall` the label sits above the field.
 * @attr {boolean} disabled - Disables the field.
 * @attr {boolean} readonly - Makes the field read-only.
 * @attr {boolean} required - Makes the field required.
 * @attr {string} name - The name sent with the form.
 * @attr {string} placeholder - Text shown while the field is empty; a date or time shows the browser's own.
 * @attr {string} autocomplete - The autofill hint of the native input.
 * @attr {string} inputmode - The virtual keyboard to show.
 * @attr {number} minlength - The shortest allowed value.
 * @attr {number} maxlength - The longest allowed value.
 * @attr {string} pattern - The pattern the value matches.
 * @attr {string} min - The smallest allowed value of a number or a date.
 * @attr {string} max - The largest allowed value of a number or a date.
 * @attr {string} step - The step between allowed values: of a time in seconds, of a date in days.
 * @slot hint - Help content under the field in place of the `hint` text, such as "Did you mean <swell-link>gmail.com</swell-link>?"; it describes the input, and hiding it with `hidden` brings the `hint` text back.
 * @slot start - Content before the text, such as an icon; an svg is drawn 4px larger than the text, in the quiet color.
 * @slot end - Content after the text, such as a card logo, a check or a button; hide it with `hidden`, and disable a button in it along with the field.
 * @csspart frame - The box that draws the field around the native input, its start and its end.
 * @csspart start - The box of the start content.
 * @csspart end - The box of the end content.
 * @fires input - The value changes as the user types; it bubbles from the native input.
 * @fires change - The user commits a new value; it bubbles from the native input.
 * @cssstate outline - The field has a border on all sides.
 * @cssstate filled - The field has a fill and a bottom border.
 * @cssstate underline - The field has a bottom border.
 * @cssstate above - The label sits above the field.
 * @cssstate floating - The label floats inside the field.
 * @cssstate invalid-focus - A focused invalid field takes the focus ring of a valid one, as the `field.invalid.focus` setting says.
 */
export class SwellInput extends SwellTextFieldElement {
  static override styles = styles;
  static override control = "input" as const;
  static override prefix = "swell-input";
  static override template = `<slot name="label"></slot><div part="frame"><span part="start"><slot name="start"></slot></span><slot name="control"></slot><span part="end"><slot name="end"></slot></span></div><slot name="hint"></slot><slot name="description"></slot>`;
  static override passed = PASSED;
  static override own = OWN;
  static override observedAttributes = SwellTextFieldElement.attributesOf(
    PASSED,
    OWN,
  );

  #control: HTMLInputElement | undefined;
  #unsubscribe: (() => void) | undefined;

  /** The current value of the field; of a date or time type in the form its `value` attribute takes, or empty while the date isn't whole. */
  override get value(): string {
    return super.value;
  }

  override set value(value: string) {
    super.value = value;
    this.#syncEmpty();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.#unsubscribe ??= onFormReset(this.#control as HTMLInputElement, () =>
      this.#syncEmpty(),
    );
    this.#syncEmpty();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#unsubscribe?.();
    this.#unsubscribe = undefined;
  }

  protected override setUpControl(control: HTMLInputElement): void {
    this.#control = control;
    control.addEventListener("keydown", (event) =>
      submitImplicitly(event, control, PICKERS.includes(control.type)),
    );
    control.addEventListener("input", () => this.#syncEmpty());
  }

  protected override update(name: string): void {
    super.update(name);
    this.#syncEmpty();
  }

  /** Marks a date or a time that is empty or not whole yet, for the stylesheet: no selector matches it, as `:placeholder-shown` does an empty text field. */
  #syncEmpty() {
    const control = this.#control;
    control?.classList.toggle(
      `${(this.definition as typeof SwellInput).prefix}-empty`,
      PICKERS.includes(control.type) && !control.value,
    );
  }

  protected override syncControl(
    name: string,
    control: HTMLInputElement,
  ): void {
    const type = this.getAttribute("type");
    if (name === "type")
      control.type = type && TYPES.includes(type) ? type : "text";
    // Firefox and Safari on a computer have no month field and draw a text field: it takes the value as it is written, and shows this month as an example.
    const written = type === "month" && control.type !== "month";
    const pattern = this.getAttribute("pattern") ?? (written ? MONTH : null);
    if (pattern === null) control.removeAttribute("pattern");
    else control.pattern = pattern;
    if (name === "type")
      control.placeholder =
        this.getAttribute("placeholder") ??
        (written ? new Date().toISOString().slice(0, 7) : " ");
  }
}

defineElement("swell-input", SwellInput);

declare global {
  interface HTMLElementTagNameMap {
    "swell-input": SwellInput;
  }
}
