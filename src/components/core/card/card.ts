import { defineElement } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import styles from "./card.css?inline";

/**
 * A card: a box that groups content, such as the details of an order or a note under a choice.
 *
 * @tag swell-card
 * @slot - The content.
 * @attr {"outline" | "filled"} appearance - How the card is drawn: with a border, or filled with the quiet background; the configured setting by default.
 * @attr {"xsmall" | "small" | "medium" | "large" | "xlarge"} size - How large the padding is: it follows the text of the size; `medium` by default.
 * @cssstate outline - The card has a border.
 * @cssstate filled - The card is filled.
 */
export class SwellCard extends SwellShadowElement {
  static override group = "card";
  static override appearance = "card";
  static override styles = styles;
}

defineElement("swell-card", SwellCard);

declare global {
  interface HTMLElementTagNameMap {
    "swell-card": SwellCard;
  }
}
