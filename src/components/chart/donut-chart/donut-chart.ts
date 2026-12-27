import { defineElement } from "../../../runtime/define.ts";
import { part, readNumber, seriesKey } from "../chart.ts";
import { SwellPlotElement, type Reading } from "../plot.ts";
import styles from "./donut-chart.css?inline";

/** The most parts a donut draws; the smallest ones after them count together. */
const MOST = 6;
/** The room between two parts, in px. */
const GAP = 2;

interface Part {
  key: string;
  name: string;
  value: number;
}

/**
 * A donut: how a whole splits into a few parts, such as orders by channel, with the total in the middle and a legend that says the value and the share of each part.
 * Of more than six parts the five largest stay, and the rest counts together. For a comparison of many names, take `<swell-bar-list>`.
 * Give it `rows`, an array of plain objects, from a script. Name it with `aria-label`, such as `Orders by channel`.
 * The pointer, a finger and the arrow keys bring out one part, with its value in the middle.
 *
 * @tag swell-donut-chart
 * @attr {string} category - The field with the name of each part, with dots for one inside, such as `customer.name`.
 * @attr {string} value - The field with the number of each part, zero or more; a record without one stays out.
 * @attr {string} total-label - The word under the total; `Total` by default.
 * @attr {string} other-label - What the smallest parts together are called; `Other` by default.
 * @attr {number} height - The height of the ring in px, which is as wide; 148 by default. The legend stands beside it, or under it in a narrow place.
 * @attr {string} empty - What it says without records; `Nothing here yet.` by default.
 * @attr {string} aria-label - The name of the chart for screen readers.
 * @attr {string} aria-labelledby - The id of an element in the page that names the chart in place of `aria-label`, such as its heading.
 */
export class SwellDonutChart extends SwellPlotElement {
  static override styles = SwellPlotElement.styles + styles;
  static override height = 148;
  static override template = `
    <div class="chart">
      <div class="ring">
        <div class="plot"><svg aria-hidden="true"></svg></div>
        <div class="middle"><b></b> <span></span></div>
      </div>
      <table><tbody></tbody></table>
    </div>
    <p class="empty" hidden></p>`;
  static override observedAttributes = [
    ...SwellPlotElement.observedAttributes,
    "total-label",
    "other-label",
  ];

  #parts: Part[] = [];
  #total = 0;
  #write: (value: number) => string = String;
  #share: (value: number) => string = String;

  constructor() {
    super();
    const table = this.find("table");
    // Not `pointerover`, which every browser also sends without a move when a row is drawn or scrolled under a still mouse.
    table.addEventListener("pointermove", (event) => {
      if (this.rests(event)) return;
      const row = (event.target as Element).closest("tr");
      this.mark(row ? Number(row.dataset.point) : this.point);
    });
    table.addEventListener("pointerleave", () => this.mark(this.point));
  }

  /** The parts in the order of the records; of too many, the largest ones and the rest together. */
  #split(): Part[] {
    const name = this.names();
    const all = this.records.flatMap((row) => {
      const value = readNumber(row, this.value);
      return value === null || value < 0 ? [] : [{ row, value }];
    });
    const kept =
      all.length > MOST
        ? new Set([...all].sort((a, b) => b.value - a.value).slice(0, MOST - 1))
        : new Set(all);
    const parts = all
      .filter((each) => kept.has(each))
      .map(({ row, value }, index) => ({
        key: seriesKey(index),
        name: name(row),
        value,
      }));
    if (all.length > kept.size)
      parts.push({
        key: "muted",
        name: this.word("other-label", "Other"),
        value: all
          .filter((each) => !kept.has(each))
          .reduce((sum, { value }) => sum + value, 0),
      });
    return parts;
  }

  protected override draw(): void {
    const parts = this.#split();
    this.#parts = parts;
    this.#total = parts.reduce((sum, { value }) => sum + value, 0);
    this.#write = this.numbers();
    this.#share = this.shares();
    this.showEmpty(!parts.length);
    this.find("table").hidden = !parts.length;
    this.#drawRing();
    this.#drawLegend();
    this.setPoints(parts.length);
  }

  #drawRing(): void {
    const size = this.height;
    this.plot.style.width = this.plot.style.height = `${size}px`;
    const thick = size * 0.12;
    const radius = (size - thick) / 2;
    const around = 2 * Math.PI * radius;
    const circle = `cx="${size / 2}" cy="${size / 2}" r="${radius}" stroke-width="${thick}"`;
    let from = 0;
    const several = this.#parts.filter(({ value }) => value > 0).length > 1;
    const arcs = this.#parts.map(({ key, value }, point) => {
      if (!value) return "";
      const length = (value / this.#total) * around;
      const drawn = several ? Math.max(1, length - GAP) : around;
      const arc = `<circle class="part" data-series="${key}" data-point="${point}" ${circle} stroke-dasharray="${drawn} ${around}" stroke-dashoffset="${-from}"/>`;
      from += length;
      return arc;
    });
    const svg = this.find<SVGSVGElement>("svg");
    svg.setAttribute("viewBox", `0 0 ${size} ${size}`);
    svg.innerHTML = !this.#parts.length
      ? ""
      : this.#total
        ? arcs.join("")
        : `<circle class="none" ${circle}/>`;
  }

  #drawLegend(): void {
    this.find("tbody").replaceChildren(
      ...this.#parts.map(({ key, name, value }, point) => {
        const row = document.createElement("tr");
        row.dataset.point = String(point);
        const head = part("th", "", name);
        (head as HTMLTableCellElement).scope = "row";
        const mark = part("i", "key");
        mark.dataset.series = key;
        head.prepend(mark);
        row.append(
          head,
          part("td", "", this.#write(value)),
          part("td", "share", this.#shareOf(value)),
        );
        return row;
      }),
    );
  }

  /** The share of a part, such as `12.9%`; one too small for a digit says so, `<0.1%`. */
  #shareOf(value: number): string {
    const share = this.#total ? value / this.#total : 0;
    return share && share < 0.0005
      ? `<${this.#share(0.001)}`
      : this.#share(share);
  }

  /** The part under the pointer: the ring counts, with a little room around it, and the middle doesn't. */
  protected override pointAt(event: MouseEvent): number | undefined {
    const box = this.plot.getBoundingClientRect();
    const x = event.clientX - box.left - box.width / 2;
    const y = event.clientY - box.top - box.height / 2;
    const far = Math.hypot(x, y) / (box.width / 2);
    if (!this.#total || far > 1.06 || far < 0.66) return undefined;
    const turn = (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1;
    let end = 0;
    const point = this.#parts.findIndex(
      ({ value }) => turn < (end += value / this.#total),
    );
    return point < 0 ? undefined : point;
  }

  protected override reading(point: number): Reading {
    const { key, name, value } = this.#parts[point] as Part;
    return {
      name,
      values: [
        { key, label: "", value: this.#write(value) },
        { key, label: "", value: this.#shareOf(value) },
      ],
    };
  }

  /** Brings out a part in the ring and in the legend, and says it in the middle, where the total stands otherwise. */
  protected override mark(point: number | undefined): void {
    const chosen = point === undefined ? undefined : this.#parts[point];
    const chart = this.find(".chart");
    chart.classList.toggle("pointing", chosen !== undefined);
    for (const mark of chart.querySelectorAll("[data-point]"))
      mark.classList.toggle(
        "on",
        (mark as HTMLElement).dataset.point === String(point),
      );
    const number = this.find("b");
    const word = this.find(".middle span");
    const { length } = this.#parts;
    number.title = number.textContent = length
      ? this.#write(chosen?.value ?? this.#total)
      : "";
    word.title = word.textContent = length
      ? (chosen?.name ?? this.word("total-label", "Total"))
      : "";
    // A long number gets smaller, to stay inside the ring.
    number.style.fontSize = `${Math.max(11, Math.min(this.height * 0.12, (this.height * 0.95) / Math.max(1, number.textContent.length)))}px`;
  }
}

defineElement("swell-donut-chart", SwellDonutChart);

declare global {
  interface HTMLElementTagNameMap {
    "swell-donut-chart": SwellDonutChart;
  }
}
