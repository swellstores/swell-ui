import { defineElement } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import styles from "./divider.css?inline";

/**
 * A divider: a line across its width, or two lines with a label between them, such as "or pay another way".
 * Without a label it is a separator for screen readers; with one, they read the label and skip the lines.
 * The host sets the space around it.
 *
 * @tag swell-divider
 * @slot - An optional label, such as text or an icon, drawn in the caption font and the secondary text color; whitespace and hidden content aren't one.
 */
export class SwellDivider extends SwellShadowElement {
  static override styles = styles;
  static override template = `<span class="line"></span><span class="label" hidden><slot></slot></span><span class="line end" hidden></span>`;

  // A framework may edit the label's text in place, which fires no `slotchange`.
  #observer = new MutationObserver(() => this.#render());

  override connectedCallback(): void {
    this.#render();
    this.#observer.observe(this, {
      childList: true,
      characterData: true,
      subtree: true,
      attributeFilter: ["hidden", "slot"],
    });
    super.connectedCallback();
  }

  override disconnectedCallback(): void {
    this.#observer.disconnect();
    super.disconnectedCallback();
  }

  /** Shows the label and the second line while the default slot shows something, and keeps the separator role for a divider without one. */
  #render() {
    const slot =
      this.shadowRoot?.querySelector<HTMLSlotElement>("slot:not([name])");
    const labelled = (slot?.assignedNodes() ?? []).some((node) =>
      node instanceof Element
        ? !node.hasAttribute("hidden")
        : node instanceof Text && node.data.trim() !== "",
    );
    for (const part of this.shadowRoot?.querySelectorAll<HTMLElement>(
      ".label, .end",
    ) ?? [])
      part.hidden = !labelled;
    // `separator` is always the kit's, so a copy that gets a label drops it; any other role is the host's.
    const role = this.getAttribute("role");
    if (!labelled && role === null) this.setAttribute("role", "separator");
    else if (labelled && role === "separator") this.removeAttribute("role");
  }
}

defineElement("swell-divider", SwellDivider);

declare global {
  interface HTMLElementTagNameMap {
    "swell-divider": SwellDivider;
  }
}
