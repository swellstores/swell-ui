import { html, type TemplateResult } from "lit";
import { type Config, configure } from "../components/core/index.ts";

/** Shows content under the configuration of an area of its own, so the examples beside it keep the kit's defaults. Settings apply to the whole page, so an area shows tokens only. */
export function inArea(
  area: string,
  config: Config,
  content: TemplateResult,
): TemplateResult {
  configure(config, area);
  return html`<swell-ui config=${area}>${content}</swell-ui>`;
}
