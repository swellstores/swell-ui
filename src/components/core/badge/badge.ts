import { defineElement } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import styles from "./badge.css?inline";

/**
 * A badge: a short label or a count, such as a subscription's interval, a discount or a quantity.
 * It is text only: screen readers read it in place, so a count needs its context in the host's markup, such as hidden text next to it.
 *
 * @tag swell-badge
 * @slot - The label.
 * @slot start - An icon before the label, drawn 1px larger than the text.
 * @attr {string} variant - Which palette of `color` the badge takes its colors from: `secondary`, quiet when filled, or a variant of the host's own; without it, the badge's own.
 * @attr {"filled" | "outline"} appearance - How the badge is drawn; the configured setting by default.
 * @attr {"xsmall" | "small" | "medium" | "large" | "xlarge"} size - How large the badge is; `medium` by default. A small one fits a count, an extra small one a count on an icon.
 * @cssstate filled - The badge is filled.
 * @cssstate outline - The badge has an outline.
 */
export class SwellBadge extends SwellShadowElement {
  static override group = "badge";
  static override appearance = "badge";
  static override styles = styles;
  static override template = `<slot name="start"></slot><slot></slot>`;
}

defineElement("swell-badge", SwellBadge);

declare global {
  interface HTMLElementTagNameMap {
    "swell-badge": SwellBadge;
  }
}
