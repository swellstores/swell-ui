import { defineElement } from "../../../runtime/define.ts";
import { SwellAxesElement, type Column, type Scale } from "../axes.ts";
import { readNumber, type ChartField } from "../chart.ts";
import styles from "./line-chart.css?inline";

/** A number with one digit after the point, for the drawing. */
const px = (value: number) => value.toFixed(1);

/**
 * A line chart: numbers over time, or over another row of steps, such as sales by day. One line stands on a soft area; `compare` adds the earlier period to it as a dashed line, and `series` draws several lines.
 * Give it `rows`, an array of plain objects, from a script. Name it with `aria-label`, such as `Sales by month`.
 * The pointer, a finger and the arrow keys show the values of one point in a tip, and screen readers also get all of them as a table. A missing value leaves a gap in the line.
 *
 * @tag swell-line-chart
 * @attr {string} category - The field with the name of each point, with dots for one inside, such as `customer.name`. A date, such as `2026-12-28` or `2026-12`, is written in the language of the nearest `lang`.
 * @attr {string} value - The field with the number of each point.
 * @attr {string} compare - The field with the number of the same point in the earlier period.
 * @attr {string} compare-label - What the earlier period is called; `Before` by default.
 * @attr {string} value-label - What the line itself is called beside it; `Now` by default.
 * @attr {number} height - The height in px, the names under the plot included; 240 by default. A legend adds its own.
 * @attr {string} empty - What it says without records; `Nothing here yet.` by default.
 * @attr {string} aria-label - The name of the chart for screen readers.
 * @attr {string} aria-labelledby - The id of an element in the page that names the chart in place of `aria-label`, such as its heading.
 */
export class SwellLineChart extends SwellAxesElement {
  static override styles = SwellAxesElement.styles + styles;
  static override observedAttributes = [
    ...SwellAxesElement.observedAttributes,
    "compare",
    "compare-label",
    "value-label",
  ];
  static override properties = [...SwellAxesElement.properties, "compare"];

  /** The field with the number of the same point in the earlier period, or a function of the record: a dashed line. */
  get compare(): ChartField {
    return this.field("compare");
  }

  set compare(field: ChartField | null | undefined) {
    this.setField("compare", field);
  }

  protected override get start(): number {
    return this.count - 1;
  }

  protected override columns(rows: readonly object[]): Column[] {
    const { compare } = this;
    const columns = super.columns(rows);
    const [first] = columns;
    if (compare && first) {
      first.label ||= this.word("value-label", "Now");
      columns.push({
        key: "muted",
        label: this.word("compare-label", "Before"),
        values: rows.map((row) => readNumber(row, compare)),
        before: true,
      });
    }
    return columns;
  }

  protected override pitch(width: number): number {
    return this.count > 1 ? width / (this.count - 1) : width;
  }

  protected override spot(point: number, width: number): [number, number] {
    return [this.count > 1 ? point * this.pitch(width) : width / 2, 0];
  }

  protected override marks(columns: Column[], scale: Scale): string {
    const { width, height, y } = scale;
    const x = (point: number) => this.spot(point, width)[0];
    const zero = y(0);
    // An area only under one line: under several they would cover each other.
    const one = columns.filter(({ before }) => !before).length === 1;
    const lines = columns.map(({ key, values, before }, index) => {
      const last = values.findLastIndex((value) => value !== null);
      let line = "";
      let area = "";
      let dots = "";
      values.forEach((value, point) => {
        if (value === null) return;
        const at = `${px(x(point))} ${px(y(value))}`;
        const starts = (values[point - 1] ?? null) === null;
        const ends = (values[point + 1] ?? null) === null;
        line += (starts ? "M" : "L") + at;
        area += `${starts ? `M${px(x(point))} ${px(zero)}` : ""}L${at}`;
        if (ends) area += `V${px(zero)}Z`;
        const dot = [
          "dot",
          starts && ends && "alone",
          one && !index && point === last && "last",
        ].filter(Boolean);
        dots += `<circle class="${dot.join(" ")}" data-point="${point}" cx="${px(x(point))}" cy="${px(y(value))}" r="3.5"/>`;
      });
      const path = `<path class="line${before ? " before" : ""}" d="${line}"/>`;
      return `<g data-series="${key}">${one && !index ? `<path class="area" fill="url(#fade)" d="${area}"/>` : ""}${path}${dots}</g>`;
    });
    const at = zero / height;
    const fade = `<linearGradient id="fade" data-series="${columns[0]?.key}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="${height}"><stop offset="0" stop-opacity="0.26"/><stop offset="${at}" stop-opacity="0"/><stop offset="1" stop-opacity="${at < 1 ? 0.26 : 0}"/></linearGradient>`;
    // The first line is the last drawn, above the others.
    return `${one ? fade : ""}<line class="cursor" y2="${height}"/>${lines.reverse().join("")}`;
  }

  protected override mark(point: number | undefined): void {
    super.mark(point);
    if (point === undefined) return;
    const cursor = this.find<SVGLineElement>(".cursor");
    const x = px(this.spot(point, this.plot.clientWidth || 640)[0]);
    cursor.setAttribute("x1", x);
    cursor.setAttribute("x2", x);
  }
}

defineElement("swell-line-chart", SwellLineChart);

declare global {
  interface HTMLElementTagNameMap {
    "swell-line-chart": SwellLineChart;
  }
}
