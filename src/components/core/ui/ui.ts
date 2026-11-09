import { configSheet } from "../../../runtime/config.ts";
import { defineElement } from "../../../runtime/define.ts";

/**
 * An area of the page with token values of its own, such as an order summary in the colors of the brand.
 * The host registers the area's configuration with `configure(config, id)`; its tokens and theme apply to everything inside the element, the host's own markup included, and every value it leaves out comes from the page.
 * The element keeps the layout of its content.
 *
 * @tag swell-ui
 * @slot - The content of the area.
 * @attr {string} config - The id of the area's configuration. An id without a configuration yet applies once the host registers one.
 */
export class SwellUi extends HTMLElement {
  connectedCallback(): void {
    // The document holds the configuration sheet; a shadow root around the area adopts it too.
    const root = this.getRootNode();
    if (
      root instanceof ShadowRoot &&
      !root.adoptedStyleSheets.includes(configSheet)
    )
      root.adoptedStyleSheets = [...root.adoptedStyleSheets, configSheet];
  }
}

defineElement("swell-ui", SwellUi);

declare global {
  interface HTMLElementTagNameMap {
    "swell-ui": SwellUi;
  }
}
