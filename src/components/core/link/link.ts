import { defineElement } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import styles from "./link.css?inline";

const PASSED = ["href", "target", "rel"];

/**
 * A link. Its anchor lives in the shadow root and takes the focus for the element.
 *
 * @tag swell-link
 * @slot - The text of the link.
 * @attr {string} href - Where the link goes; without it the element is plain text.
 * @attr {string} target - Where to open the link.
 * @attr {string} rel - How the target relates to the page.
 * @attr {"primary" | "secondary"} variant - Which color the link takes; `secondary` is the text color.
 * @csspart link - The anchor.
 */
export class SwellLink extends SwellShadowElement {
  static override group = "link";
  static override styles = styles;
  static override template = `<a part="link"><slot></slot></a>`;
  static override shadowOptions: ShadowRootInit = {
    mode: "open",
    delegatesFocus: true,
  };
  static override observedAttributes = [
    ...SwellShadowElement.observedAttributes,
    ...PASSED,
  ];

  override connectedCallback(): void {
    for (const name of PASSED) this.#sync(name);
    super.connectedCallback();
  }

  protected override update(name: string): void {
    if (PASSED.includes(name)) this.#sync(name);
  }

  #sync(name: string) {
    const anchor = this.shadowRoot?.querySelector("a");
    const value = this.getAttribute(name);
    if (!anchor) return;
    if (value === null) anchor.removeAttribute(name);
    else anchor.setAttribute(name, value);
  }
}

defineElement("swell-link", SwellLink);

declare global {
  interface HTMLElementTagNameMap {
    "swell-link": SwellLink;
  }
}
