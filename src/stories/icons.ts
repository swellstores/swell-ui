import { html, svg, type TemplateResult } from "lit";

/**
 * Icons for the stories. The kit has no icon set: a host passes its own icons into a component's slots, as these stories do.
 * Each takes the slot it goes into, and an optional inline style.
 */
const icon =
  (body: TemplateResult) =>
  (slot: string, style = ""): TemplateResult =>
    html`<svg
      slot=${slot}
      style=${style}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.75"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      ${body}
    </svg>`;

export const search = icon(
  svg`<circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.3-4.3"></path>`,
);
export const check = icon(svg`<path d="M20 6 9 17l-5-5"></path>`);
export const user = icon(
  svg`<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle>`,
);
export const plus = icon(
  svg`<path d="M5 12h14"></path><path d="M12 5v14"></path>`,
);
export const arrowLeft = icon(
  svg`<path d="m12 19-7-7 7-7"></path><path d="M19 12H5"></path>`,
);
export const arrowRight = icon(
  svg`<path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path>`,
);
export const pin = icon(
  svg`<path d="M20 10c0 5-5.5 10.2-7.4 11.8a1 1 0 0 1-1.2 0C9.5 20.2 4 15 4 10a8 8 0 0 1 16 0"></path><circle cx="12" cy="10" r="3"></circle>`,
);
