import { defineElement } from "../../../runtime/define.ts";
import { SwellOptionElement } from "../select/select-option.ts";
import { ownId } from "./lookup-list.ts";
import styles from "./lookup-option.css?inline";

let apply: (option: SwellLookupOption, on: boolean) => void;

/** Marks `option` as the one the field's keyboard points at, or clears the mark. */
export function activate(option: SwellLookupOption, on: boolean): void {
  apply(option, on);
}

/**
 * One suggestion of a lookup. It lives only as a child of `<swell-lookup-list>`.
 * Choosing it clicks it: the host reads the option from the `click`. A click on a disabled suggestion reaches the host's handlers too, and the field ignores it.
 *
 * @tag swell-lookup-option
 * @slot - The label of the suggestion; the field writes its text into the input when it is chosen.
 * @slot start - Content before the label, such as an icon.
 * @attr {string} value - The value of the suggestion, such as the id of a place; the label by default.
 * @attr {string} hint - A second line under the label.
 * @attr {boolean} disabled - Disables the suggestion.
 * @cssstate focused - The field's keyboard points at the suggestion.
 * @cssstate disabled - The suggestion is disabled.
 */
export class SwellLookupOption extends SwellOptionElement {
  static override styles = SwellOptionElement.styles + styles;
  static override focusable = false;

  static {
    apply = (option, on) => option.#activate(on);
  }

  override connectedCallback(): void {
    ownId(this, "swell-lookup-option");
    super.connectedCallback();
  }

  #activate(on: boolean) {
    this.setAttribute("aria-selected", String(on));
    if (on) this.internals.states.add("focused");
    else this.internals.states.delete("focused");
  }
}

defineElement("swell-lookup-option", SwellLookupOption);

declare global {
  interface HTMLElementTagNameMap {
    "swell-lookup-option": SwellLookupOption;
  }
}
