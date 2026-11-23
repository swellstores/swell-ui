import { defineElement } from "../../../runtime/define.ts";
import { submitImplicitly } from "../../../runtime/form.ts";
import { SwellTextFieldElement } from "../../../runtime/text-field.ts";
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

/**
 * A text field: a native input with its label, hint and error, rendered into light DOM.
 *
 * @tag swell-input
 * @attr {string} label - The label of the field.
 * @attr {string} optional - A marker after the label, such as `(optional)`, in the host's language; it joins the field's name.
 * @attr {string} hint - Help text under the field.
 * @attr {string} error - The error shown while the field is invalid.
 * @attr {boolean} invalid - Marks the field invalid and shows the error.
 * @attr {string} value - The default value.
 * @attr {"text" | "email" | "tel" | "password" | "number" | "search" | "url"} type - The kind of value; `text` by default.
 * @attr {"outline" | "filled" | "underline"} appearance - How the field is drawn; the configured setting by default.
 * @attr {"xsmall" | "small" | "medium" | "large" | "xlarge"} size - How large the field is; `medium` by default. At `xsmall` the label sits above the field.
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
  static override own = ["type"];
  static override observedAttributes = SwellTextFieldElement.attributesOf(
    PASSED,
    ["type"],
  );

  protected override setUpControl(control: HTMLInputElement): void {
    control.addEventListener("keydown", (event) =>
      submitImplicitly(event, event.currentTarget as HTMLInputElement),
    );
  }

  protected override syncControl(
    name: string,
    control: HTMLInputElement,
  ): void {
    if (name !== "type") return;
    const value = this.getAttribute("type");
    control.type = value && TYPES.includes(value) ? value : "text";
  }
}

defineElement("swell-input", SwellInput);

declare global {
  interface HTMLElementTagNameMap {
    "swell-input": SwellInput;
  }
}
