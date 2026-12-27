import { defineElement } from "../../../runtime/define.ts";
import { SwellAxesElement, type Column, type Scale } from "../axes.ts";
import styles from "./bar-chart.css?inline";

/** The widest bar, the room between two bars that touch, and the radius of a bar's end, in px. */
const WIDEST = 40;
const GAP = 2;
const ROUND = 3;

/** A bar from `base` to `end`, rounded at its end unless it is `flat`. */
function bar(
  x: number,
  width: number,
  base: number,
  end: number,
  flat: boolean,
): string {
  const length = Math.abs(end - base);
  const round = flat ? 0 : Math.min(ROUND, width / 2, length);
  const back = end < base ? round : -round;
  const px = (value: number) => Number(value.toFixed(2));
  return `M${px(x)} ${px(base)}V${px(end + back)}Q${px(x)} ${px(end)} ${px(x + round)} ${px(end)}H${px(x + width - round)}Q${px(x + width)} ${px(end)} ${px(x + width)} ${px(end + back)}V${px(base)}Z`;
}

/**
 * A bar chart: numbers side by side, such as sales by month. `series` draws several bars for each name, side by side, or on each other with `stacked`. For names in a ranking, such as the best products, take `<swell-bar-list>`.
 * Give it `rows`, an array of plain objects, from a script. Name it with `aria-label`, such as `Sales by month`.
 * The pointer, a finger and the arrow keys show the values of one name in a tip, and screen readers also get all of them as a table.
 *
 * @tag swell-bar-chart
 * @attr {string} category - The field with the name of each bar, with dots for one inside, such as `customer.name`. A date, such as `2026-12-28` or `2026-12`, is written in the language of the nearest `lang`.
 * @attr {string} value - The field with the number of each bar.
 * @attr {boolean} stacked - Puts the bars of several `series` on each other, for parts that add up.
 * @attr {number} height - The height in px, the names under the plot included; 240 by default. A legend adds its own.
 * @attr {string} empty - What it says without records; `Nothing here yet.` by default.
 * @attr {string} aria-label - The name of the chart for screen readers.
 * @attr {string} aria-labelledby - The id of an element in the page that names the chart in place of `aria-label`, such as its heading.
 */
export class SwellBarChart extends SwellAxesElement {
  static override styles = SwellAxesElement.styles + styles;
  static override observedAttributes = [
    ...SwellAxesElement.observedAttributes,
    "stacked",
  ];
  static override properties = [...SwellAxesElement.properties, "stacked"];

  #reach = 0;

  get stacked(): boolean {
    return this.hasAttribute("stacked");
  }

  set stacked(value: boolean) {
    this.toggleAttribute("stacked", Boolean(value));
  }

  protected override range(columns: Column[]): number[] {
    if (!this.stacked) return super.range(columns);
    return Array.from({ length: this.count }, (_, point) => {
      const numbers = columns.map(({ values }) => values[point] ?? 0);
      const sum = (sign: number) =>
        numbers.reduce((all, value) => all + Math.max(0, value * sign), 0);
      return [sum(1), -sum(-1)];
    }).flat();
  }

  protected override pitch(width: number): number {
    return width / this.count;
  }

  protected override spot(point: number, width: number): [number, number] {
    return [(point + 0.5) * this.pitch(width), this.#reach];
  }

  protected override marks(columns: Column[], { width, y }: Scale): string {
    const { stacked } = this;
    const pitch = this.pitch(width);
    const beside = stacked ? 1 : columns.length;
    const gap = beside > 1 && pitch / beside > 6 ? GAP : 0;
    // Whole pixels for sharp edges, while there are pixels to spare.
    const snap = pitch / beside < 8 ? (value: number) => value : Math.round;
    const wide = Math.max(
      1,
      snap(Math.min(WIDEST, (pitch * 0.7 - gap * (beside - 1)) / beside)),
    );
    const group = beside * wide + (beside - 1) * gap;
    this.#reach = group / 2;
    return Array.from({ length: this.count }, (_, point) => {
      const start = snap(this.spot(point, width)[0] - group / 2);
      const sums = [0, 0];
      // The bar at each end of a stack is the one with a round end.
      const ends = [1, -1].map((sign) =>
        columns.findLastIndex(({ values }) => (values[point] ?? 0) * sign > 0),
      );
      return columns
        .map(({ key, values }, index) => {
          const value = values[point];
          if (!value) return "";
          const side = value > 0 ? 0 : 1;
          const from = stacked ? (sums[side] as number) : 0;
          if (stacked) sums[side] = from + value;
          // At least a pixel, so a small number is not missing; a gap where a bar stands on another.
          const base = y(from) + (from ? (value > 0 ? -GAP : GAP) : 0);
          const end = y(from + value);
          const least =
            value > 0 ? Math.min(end, base - 1) : Math.max(end, base + 1);
          const x = start + (stacked ? 0 : index * (wide + gap));
          return `<path class="bar" data-series="${key}" data-point="${point}" d="${bar(x, wide, base, least, stacked && ends[side] !== index)}"/>`;
        })
        .join("");
    }).join("");
  }
}

defineElement("swell-bar-chart", SwellBarChart);

declare global {
  interface HTMLElementTagNameMap {
    "swell-bar-chart": SwellBarChart;
  }
}
