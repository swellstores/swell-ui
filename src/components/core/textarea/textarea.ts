import { defineElement } from "../../../runtime/define.ts";
import { SwellTextFieldElement } from "../../../runtime/text-field.ts";
import styles from "./textarea.css?inline";

const PASSED = ["name", "autocomplete", "minlength", "maxlength", "rows"];

/**
 * A text field for several lines: a native textarea with its label, hint and error, rendered into light DOM.
 * Enter adds a line; the field grows only when the user drags its corner.
 *
 * @tag swell-textarea
 * @attr {string} label - The label of the field. Without it, such as in a table's cell, the field takes its name from its own `aria-label`.
 * @attr {string} optional - A marker after the label, such as `(optional)`, in the host's language; it joins the field's name.
 * @attr {string} hint - Help text under the field.
 * @slot hint - Help content under the field in place of the `hint` text; it describes the textarea, and hiding it with `hidden` brings the `hint` text back.
 * @attr {string} error - The error shown while the field is invalid.
 * @attr {boolean} invalid - Marks the field invalid and shows the error.
 * @attr {string} value - The default value.
 * @attr {"outline" | "filled" | "underline"} appearance - How the field is drawn; the configured setting by default.
 * @attr {"xsmall" | "small" | "medium" | "large" | "xlarge"} size - How large the field is; `medium` by default. At `xsmall` the label sits above the field.
 * @attr {boolean} disabled - Disables the field.
 * @attr {boolean} readonly - Makes the field read-only.
 * @attr {boolean} required - Makes the field required.
 * @attr {string} name - The name sent with the form.
 * @attr {string} placeholder - Text shown while the field is empty.
 * @attr {string} autocomplete - The autofill hint of the native textarea.
 * @attr {number} minlength - The shortest allowed value.
 * @attr {number} maxlength - The longest allowed value.
 * @attr {number} rows - The visible lines; 2 by default.
 * @csspart frame - The box that draws the field around the native textarea.
 * @fires input - The value changes as the user types; it bubbles from the native textarea.
 * @fires change - The user commits a new value; it bubbles from the native textarea.
 * @cssstate outline - The field has a border on all sides.
 * @cssstate filled - The field has a fill and a bottom border.
 * @cssstate underline - The field has a bottom border.
 * @cssstate above - The label sits above the field.
 * @cssstate floating - The label floats inside the field.
 * @cssstate invalid-focus - A focused invalid field takes the focus ring of a valid one, as the `field.invalid.focus` setting says.
 */
export class SwellTextarea extends SwellTextFieldElement {
  static override styles = styles;
  static override control = "textarea" as const;
  static override prefix = "swell-textarea";
  static override passed = PASSED;
  static override observedAttributes =
    SwellTextFieldElement.attributesOf(PASSED);
}

defineElement("swell-textarea", SwellTextarea);

declare global {
  interface HTMLElementTagNameMap {
    "swell-textarea": SwellTextarea;
  }
}
