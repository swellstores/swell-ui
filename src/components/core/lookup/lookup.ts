import { defineElement } from "../../../runtime/define.ts";
import inputStyles from "../input/input.css?inline";
import { SwellInput } from "../input/input.ts";
import { linkSelect, syncOption } from "../select/select-option.ts";
import { ownId } from "./lookup-list.ts";
import { SwellLookupOption } from "./lookup-option.ts";

/** The popup in the shadow root: the host's list, then its action. */
const POPUP = `<div part="list" popover="manual"><slot></slot><slot name="action"></slot></div>`;

/**
 * A text field with suggestions: a combobox in ARIA terms. The host loads the suggestions, such as addresses,
 * and puts them into a `<swell-lookup-list>` child as `<swell-lookup-option>` elements; the field shows them under itself.
 * It is a `<swell-input>` in everything else: its native input stays in light DOM, so autofill works as in any field.
 *
 * @tag swell-lookup
 * @slot - The list of suggestions, a `<swell-lookup-list>`; while it is there, the input is a combobox.
 * @slot action - A row at the end of the list, such as a button that opens a manual form.
 * @csspart list - The popup that holds the list and the action.
 */
export class SwellLookup extends SwellInput {
  // The input's stylesheet starts every selector with its tag, so the lookup takes it with its own tag.
  static override styles = inputStyles.replaceAll(
    "swell-input",
    "swell-lookup",
  );
  static override prefix = "swell-lookup";
  static override template = SwellInput.template + POPUP;

  #control: HTMLInputElement | undefined;
  #label: HTMLElement | undefined;
  /** The list the options report their changes through. */
  #linked: Element | undefined;
  #scheduled = false;

  constructor() {
    super();
    const root = this.shadowRoot as ShadowRoot;
    root
      .querySelector('[part="list"] > slot:not([name])')
      ?.addEventListener("slotchange", () => this.#schedule());
  }

  protected override setUpControl(control: HTMLInputElement): void {
    super.setUpControl(control);
    this.#control = control;
  }

  protected override render(): void {
    super.render();
    const control = this.#control as HTMLInputElement;
    this.#label = this.querySelector(
      ":scope > .swell-lookup-label",
    ) as HTMLElement;
    this.#label.id = `${control.id}-label`;
    this.#sync();
  }

  /** The host's list: a direct child, upgraded or not. */
  #list(): HTMLElement | undefined {
    return [...this.children].find(
      (child): child is HTMLElement => child.localName === "swell-lookup-list",
    );
  }

  #options(): SwellLookupOption[] {
    return [...(this.#list()?.children ?? [])].filter(
      (child): child is SwellLookupOption => child instanceof SwellLookupOption,
    );
  }

  /** Syncs once after a burst of changes, such as a framework replacing every option. */
  #schedule() {
    if (this.#scheduled) return;
    this.#scheduled = true;
    queueMicrotask(() => {
      this.#scheduled = false;
      this.#sync();
    });
  }

  #sync() {
    const control = this.#control;
    if (!control) return;
    const list = this.#list();
    if (list && list !== this.#linked) {
      linkSelect(list, { choose: () => {}, refresh: () => this.#schedule() });
      this.#linked = list;
    }
    if (list) {
      ownId(list, "swell-lookup-list");
      list.setAttribute("aria-labelledby", (this.#label as HTMLElement).id);
      control.setAttribute("role", "combobox");
      control.setAttribute("aria-autocomplete", "list");
      control.setAttribute("aria-expanded", "false");
      control.setAttribute("aria-controls", list.id);
    } else
      for (const name of [
        "role",
        "aria-autocomplete",
        "aria-expanded",
        "aria-controls",
      ])
        control.removeAttribute(name);
    for (const option of this.#options())
      syncOption(option, { selected: false, disabled: option.disabled });
  }
}

defineElement("swell-lookup", SwellLookup);

declare global {
  interface HTMLElementTagNameMap {
    "swell-lookup": SwellLookup;
  }
}
