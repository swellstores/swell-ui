import { defineElement } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";

const given = new WeakMap<Element, string>();
let count = 0;

/**
 * Gives an element an id of its own, unless the host gave it one.
 * A deep clone copies the id it was given, so a copied id is replaced with a new one.
 */
export function ownId(element: Element, prefix: string): void {
  const id = element.id;
  if (id && (!id.startsWith(`${prefix}-`) || given.get(element) === id)) return;
  element.id = `${prefix}-${++count}`;
  given.set(element, element.id);
}

/**
 * The list of a lookup's suggestions. It lives only as a child of `<swell-lookup>`, which shows it under the field while it opens.
 *
 * @tag swell-lookup-list
 * @slot - The suggestions, `<swell-lookup-option>` elements.
 */
export class SwellLookupList extends SwellShadowElement {
  static override styles = ":host { display: block; }";

  override connectedCallback(): void {
    if (!this.hasAttribute("role")) this.setAttribute("role", "listbox");
    ownId(this, "swell-lookup-list");
    super.connectedCallback();
  }
}

defineElement("swell-lookup-list", SwellLookupList);

declare global {
  interface HTMLElementTagNameMap {
    "swell-lookup-list": SwellLookupList;
  }
}
