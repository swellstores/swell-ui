import { defineElement } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import { fits } from "./stat.ts";
import styles from "./stats.css?inline";

/** The narrowest column of a group, in px; a wider number takes fewer columns. */
const NARROWEST = 164;

/**
 * The numbers that sum up a page, side by side in one frame, with even columns: as many as fit, spread over even rows, so four that don't fit in one row stand two and two.
 * Three to six say the most; put them above the table or the chart they sum up.
 *
 * @tag swell-stats
 * @slot - The numbers, `<swell-stat>` elements.
 * @attr {"plain"} appearance - `plain` draws a quiet strip without a frame, for numbers over a list; only the attribute sets it.
 * @cssstate plain - The numbers have no frame.
 */
export class SwellStats extends SwellShadowElement {
  static override group = "stats";
  static override appearance = "stats";
  static override appearances = ["plain"];
  static override styles = styles;
  static override template = `<div class="ruler"></div><div class="grid"><slot></slot></div>`;

  #resized: ResizeObserver | undefined;
  #changed = new MutationObserver(() => this.#lay());

  constructor() {
    super();
    // Without it, as in jsdom, the stylesheet's own columns stay.
    if (typeof ResizeObserver !== "undefined")
      this.#resized = new ResizeObserver(() => this.#lay());
  }

  override connectedCallback(): void {
    super.connectedCallback();
    // The ruler has no height, which the columns change: an observer that changes what it observes reports an error.
    this.#resized?.observe(this.#find(".ruler"));
    this.#changed.observe(this, {
      attributes: true,
      characterData: true,
      childList: true,
      subtree: true,
    });
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#resized?.disconnect();
    this.#changed.disconnect();
  }

  #find(selector: string): HTMLElement {
    return this.shadowRoot?.querySelector(selector) as HTMLElement;
  }

  /** Takes as many columns as fit, over even rows, and fewer while a number is wider than its column. */
  #lay() {
    const stats = [...this.children].filter(
      (child) => !(child as HTMLElement).hidden,
    );
    if (!this.#resized || !this.clientWidth || !stats.length) return;
    const grid = this.#find(".grid");
    let fit = Math.max(1, Math.floor(this.clientWidth / NARROWEST));
    let columns: number;
    do {
      columns = Math.ceil(stats.length / Math.ceil(stats.length / fit));
      grid.style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;
      grid.classList.toggle("several", columns > 1);
      grid.classList.toggle("two", columns === 2);
      fit = columns - 1;
    } while (fit && !stats.every(fits));
  }
}

defineElement("swell-stats", SwellStats);

declare global {
  interface HTMLElementTagNameMap {
    "swell-stats": SwellStats;
  }
}
