import { html, type TemplateResult } from "lit";
import { configure } from "../components/core/index.ts";

/** A host's own variant, such as a store's promotion: a palette of `color`. */
const PROMO = {
  background: { light: "#c2410c", dark: "#fb923c" },
  foreground: { light: "#ffffff", dark: "#1c1917" },
  border: { light: "#c2410c", dark: "#fb923c" },
  accent: { light: "#c2410c", dark: "#fdba74" },
};

/** Shows `content` in an area whose configuration adds the `promo` variant, so the page keeps the configuration the toolbar sets. */
export function withPromo(content: TemplateResult): TemplateResult {
  configure({ color: { promo: PROMO } }, "promo");
  return html`<swell-ui config="promo">${content}</swell-ui>`;
}
