import { defineElement } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import styles from "./divider.css?inline";

/**
 * A divider: a line across its width, or two lines with a label between them, such as "or pay another way".
 * Without a label it is a separator for screen readers; with one, they read the label and skip the lines.
 * The host sets the space around it.
 *
 * @tag swell-divider
 * @slot - An optional label, drawn in the caption font and the secondary text color; whitespace alone isn't one.
 */
export class SwellDivider extends SwellShadowElement {
  static override styles = styles;
  static override template = `<span class="line"></span><span class="label" hidden><slot></slot></span><span class="line" hidden></span>`;

  // A framework may edit the label's text in place, which fires no `slotchange`.
  #observer = new MutationObserver(() => this.#render());
  #ownRole = false;

  override connectedCallback(): void {
    this.#render();
    this.#observer.observe(this, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    super.connectedCallback();
  }

  override disconnectedCallback(): void {
    this.#observer.disconnect();
    super.disconnectedCallback();
  }

  #render() {
    const labelled = Boolean(this.textContent?.trim());
    for (const part of this.shadowRoot?.querySelectorAll<HTMLElement>(
      ".label, .line + .label + .line",
    ) ?? [])
      part.hidden = !labelled;
    // A role the host put in place of the separator role is the host's.
    if (this.#ownRole && this.getAttribute("role") !== "separator")
      this.#ownRole = false;
    if (!labelled && !this.hasAttribute("role")) {
      this.setAttribute("role", "separator");
      this.#ownRole = true;
    } else if (labelled && this.#ownRole) {
      this.removeAttribute("role");
      this.#ownRole = false;
    }
  }
}

defineElement("swell-divider", SwellDivider);

declare global {
  interface HTMLElementTagNameMap {
    "swell-divider": SwellDivider;
  }
}
