import { resolveSetting } from "../../../runtime/config.ts";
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
 * @attr {string} variant - Which palette of `color` the badge takes its colors from: `secondary`, quiet, or a variant of the host's own; without it, the badge's own.
 * @attr {"danger" | "success" | "warning"} type - What the badge reports, such as an order's status: a filled one takes a soft fill of the type's color, an outline one a border in it, and both keep the text of the page by default, as `badge.<type>.color` sets. A variant's palette takes precedence over the type's colors.
 * @attr {"filled" | "outline"} appearance - How the badge is drawn; the configured setting by default.
 * @attr {"xsmall" | "small" | "medium" | "large" | "xlarge"} size - How large the badge is; `medium` by default. A small one fits a count, an extra small one a count on an icon.
 * @cssstate filled - The badge is filled.
 * @cssstate outline - The badge has an outline.
 * @cssstate filled-border - A filled badge draws its border, as the `badge.filled.border` setting says.
 */
export class SwellBadge extends SwellShadowElement {
  static override group = "badge";
  static override appearance = "badge";
  static override styles = styles;
  static override template = `<slot name="start"></slot><slot></slot>`;

  protected override extraStates(): string[] {
    return resolveSetting("badge.filled", "border") === "solid"
      ? ["filled-border"]
      : [];
  }
}

defineElement("swell-badge", SwellBadge);

declare global {
  interface HTMLElementTagNameMap {
    "swell-badge": SwellBadge;
  }
}
