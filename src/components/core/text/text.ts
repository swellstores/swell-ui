import { defineElement } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import styles from "./text.css?inline";

const LEVELS: Record<string, number> = { title: 1, heading: 2, subheading: 3 };

/**
 * Text: a title, a heading, a subheading, strong text, body text, a caption, a footnote or an eyebrow.
 *
 * @tag swell-text
 * @slot - The text.
 * @attr {string} variant - Which palette of `color` the text takes its color from: `secondary`, quiet text, or a variant of the host's own; without it, the text color.
 * @attr {"title" | "heading" | "subheading" | "strong" | "body" | "caption" | "footnote" | "eyebrow"} type - What the text is; body text by default. An eyebrow is uppercase.
 * @attr {number} level - The heading level, 1 to 6: it makes text of any type a heading. A title, a heading and a subheading are headings of level 1, 2 and 3 by default.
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
    // A role the host put in place of the heading role is the host's.
    if (this.#ownRole && this.getAttribute("role") !== "heading")
      this.#ownRole = false;
    const type = this.getAttribute("type") ?? "";
    const own = Number(this.getAttribute("level"));
    const level =
      Number.isInteger(own) && own >= 1 && own <= 6
        ? own
        : Object.hasOwn(LEVELS, type)
          ? LEVELS[type]
          : undefined;
    if (level === undefined) {
      if (this.#ownRole) {
        this.removeAttribute("role");
        this.removeAttribute("aria-level");
        this.#ownRole = false;
      }
      return;
    }
    if (this.hasAttribute("role") && !this.#ownRole) return;
    this.setAttribute("role", "heading");
    this.setAttribute("aria-level", String(level));
    this.#ownRole = true;
  }
}

defineElement("swell-text", SwellText);

declare global {
  interface HTMLElementTagNameMap {
    "swell-text": SwellText;
  }
}
