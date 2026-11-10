import { defineElement } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import styles from "./thumbnail.css?inline";

/**
 * A thumbnail: a picture, an icon or initials in a small box, such as the photo of a cart line or a person's avatar.
 * It is decoration, hidden from screen readers, with its badge; with `aria-label` it is an image with that name, which then carries what the badge says, such as the quantity.
 * `aria-hidden="true"` and `role="img"` count as the kit's; any other value is the host's and stays.
 *
 * @tag swell-thumbnail
 * @slot - An `<img>`, which covers the box, an svg icon, or initials.
 * @slot badge - A `<swell-badge>` over the top end corner, such as the quantity of a cart line.
 * @attr {string} variant - Which palette of `color` the box takes its colors from: `secondary`, the quiet colors with a border, as for a product without a photo, or a variant of the host's own; without it, the accent, as for an avatar.
 * @attr {"xsmall" | "small" | "medium" | "large" | "xlarge"} size - How large the box is: the height of a control of the size; `medium` by default.
 * @attr {"circle"} shape - Rounds the box fully, as for an avatar.
 */
export class SwellThumbnail extends SwellShadowElement {
  static override group = "thumbnail";
  static override styles = styles;
  static override template = `<div class="box"><slot></slot></div><slot name="badge"></slot>`;
  static override observedAttributes = [
    ...SwellShadowElement.observedAttributes,
    "aria-label",
  ];

  override connectedCallback(): void {
    this.#syncRole();
    super.connectedCallback();
  }

  protected override update(name: string): void {
    if (name === "aria-label") this.#syncRole();
  }

  /** A named thumbnail is an image; any other is hidden from screen readers. */
  #syncRole() {
    const named = this.hasAttribute("aria-label");
    if (named && !this.hasAttribute("role")) this.setAttribute("role", "img");
    else if (!named && this.getAttribute("role") === "img")
      this.removeAttribute("role");
    if (!named && !this.hasAttribute("aria-hidden"))
      this.setAttribute("aria-hidden", "true");
    else if (named && this.getAttribute("aria-hidden") === "true")
      this.removeAttribute("aria-hidden");
  }
}

defineElement("swell-thumbnail", SwellThumbnail);

declare global {
  interface HTMLElementTagNameMap {
    "swell-thumbnail": SwellThumbnail;
  }
}
