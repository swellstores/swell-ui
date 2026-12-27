import { defineElement } from "../../../runtime/define.ts";
import checkboxStyles from "../checkbox/checkbox.css?inline";
import { SwellCheckbox } from "../checkbox/checkbox.ts";
import styles from "./switch.css?inline";

/**
 * A switch: a checkbox drawn as a track with a thumb, for a setting that takes effect at once, such as turning syncing on. Screen readers announce it as a switch, on or off.
 *
 * @tag swell-switch
 * @attr {string} label - The label beside the switch. Without it, such as in a table's cell, the switch takes its name from its own `aria-label`.
 * @attr {string} hint - Help text under the switch.
 * @attr {string} error - The error shown while the switch is invalid.
 * @attr {boolean} invalid - Marks the switch invalid and shows the error.
 * @attr {boolean} checked - The default state: on.
 * @attr {string} value - The value sent with the form while on; `on` by default.
 * @attr {boolean} disabled - Disables the switch.
 * @attr {boolean} required - Makes the switch required: it must be on.
 * @attr {string} name - The name sent with the form.
 * @attr {"xsmall" | "small" | "medium" | "large" | "xlarge"} size - How large the switch is: the label takes the text of the size and the track grows with it; `medium` by default. The target stays at least 24px.
 * @fires change - The user turns the switch on or off; it bubbles from the native input.
 */
export class SwellSwitch extends SwellCheckbox {
  // The checkbox's stylesheet starts every selector and class with its tag, so the switch takes it with its own tag.
  static override styles =
    checkboxStyles.replaceAll("swell-checkbox", "swell-switch") + styles;

  protected override render(): void {
    super.render();
    this.querySelector(".swell-switch-control")?.setAttribute("role", "switch");
    // The thumb is drawn by the stylesheet in place of the checkbox's check
    this.querySelector(".swell-switch-box")?.replaceChildren();
  }
}

defineElement("swell-switch", SwellSwitch);

declare global {
  interface HTMLElementTagNameMap {
    "swell-switch": SwellSwitch;
  }
}
