import { html, nothing, type TemplateResult } from "lit";
import "../components/core/text/text.ts";

/** A titled part of a story, with an optional note under the title. */
export function section(
  title: string,
  content: TemplateResult,
  note?: string,
): TemplateResult {
  return html`
    <section class="sb-section">
      <swell-text type="subheading" level="2">${title}</swell-text>
      ${
        note
          ? html`<swell-text variant="secondary">${note}</swell-text>`
          : nothing
      }
      ${content}
    </section>
  `;
}

/** One example with its caption. */
export function example(
  caption: string,
  content: TemplateResult,
): TemplateResult {
  return html`
    <figure class="sb-example">
      <div class="sb-sample">${content}</div>
      <figcaption class="sb-caption">${caption}</figcaption>
    </figure>
  `;
}

/** Examples one under another in a column, for examples that change their height, such as one that opens: a row would stretch its neighbors. */
export function stack(...examples: TemplateResult[]): TemplateResult {
  return html`<div class="sb-stack">${examples}</div>`;
}

/** Examples laid out side by side, wrapping to the width. */
export function grid(...examples: TemplateResult[]): TemplateResult {
  return html`<div class="sb-grid">${examples}</div>`;
}

/** A story made of sections. */
export function sections(...parts: TemplateResult[]): TemplateResult {
  return html`<div class="sb-page">${parts}</div>`;
}
