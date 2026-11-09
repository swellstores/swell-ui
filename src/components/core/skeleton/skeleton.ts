import { defineElement } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import styles from "./skeleton.css?inline";

/**
 * A skeleton: a shimmering bar that stands in for content while it loads, such as a delivery option's name and price.
 * The host sets its width through `style` and marks the region it fills with `aria-busy="true"`; the skeleton itself is hidden from screen readers.
 * Screen readers don't all announce `aria-busy`, so a host can also say what is loading in a polite message, such as a visually hidden `<swell-status>`.
 *
 * @tag swell-skeleton
 * @slot - The bars of a card.
 * @attr {"xsmall" | "small" | "medium" | "large" | "xlarge"} size - How large the skeleton is: a bar is 4px lower than the text of the size, a card as high as a control; `medium` by default. The bars of a card keep their own size, so give them the card's.
 * @attr {"card"} appearance - `card` draws the empty frame of an option card with its bars at its ends; only the attribute sets it. Without it, the skeleton is a bar.
 * @cssstate card - The skeleton is the frame of an option card.
 */
export class SwellSkeleton extends SwellShadowElement {
  static override appearance = "skeleton";
  static override appearances = ["card"];
  static override styles = styles;

  override connectedCallback(): void {
    if (!this.hasAttribute("aria-hidden"))
      this.setAttribute("aria-hidden", "true");
    super.connectedCallback();
  }
}

defineElement("swell-skeleton", SwellSkeleton);

declare global {
  interface HTMLElementTagNameMap {
    "swell-skeleton": SwellSkeleton;
  }
}
