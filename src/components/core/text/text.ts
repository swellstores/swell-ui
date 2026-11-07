import { defineElement } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import styles from "./text.css?inline";

const LEVELS: Record<string, number> = { heading: 2, subheading: 3 };

/**
 * Text: body text, a heading, a subheading or a caption.
 *
 * @tag swell-text
 * @slot - The text.
 * @attr {"primary" | "secondary"} variant - Which color the text takes; `secondary` is quiet text.
 * @attr {"body" | "heading" | "subheading" | "caption"} type - What the text is; body text by default.
 * @attr {number} level - The heading level, 1 to 6; 2 for a heading and 3 for a subheading by default.
 */
export class SwellText extends SwellShadowElement {
  static override group = "text";
  static override styles = styles;
  static override observedAttributes = [
    ...SwellShadowElement.observedAttributes,
    "level",
  ];

  #ownRole = false;

  override connectedCallback(): void {
    this.#syncRole();
    super.connectedCallback();
  }

  protected override update(name: string): void {
    if (name === "type" || name === "level") this.#syncRole();
  }

  #syncRole() {
    const type = this.getAttribute("type") ?? "";
    const defaultLevel = Object.hasOwn(LEVELS, type) ? LEVELS[type] : undefined;
    if (defaultLevel === undefined) {
      if (this.#ownRole) {
        this.removeAttribute("role");
        this.removeAttribute("aria-level");
        this.#ownRole = false;
      }
      return;
    }
    if (this.hasAttribute("role") && !this.#ownRole) return;
    const level = Number(this.getAttribute("level"));
    this.setAttribute("role", "heading");
    this.setAttribute(
      "aria-level",
      String(
        Number.isInteger(level) && level >= 1 && level <= 6
          ? level
          : defaultLevel,
      ),
    );
    this.#ownRole = true;
  }
}

defineElement("swell-text", SwellText);

declare global {
  interface HTMLElementTagNameMap {
    "swell-text": SwellText;
  }
}
