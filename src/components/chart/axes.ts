/* eslint-disable @typescript-eslint/no-explicit-any -- a host's records have a type of their own; the frameworks' generated types copy the type of `series` with its comments, so it is spelled out there and explained here */
import { NONE, part, readNumber, seriesKey } from "./chart.ts";
import styles from "./axes.css?inline";
import { SwellPlotElement, type Reading } from "./plot.ts";

/** The numbers of one series, a line or the bars of one color, with the name of its color. */
export interface Column {
  key: string;
  label: string;
  values: (number | null)[];
  /** The earlier period of a line. */
  before?: boolean;
}

/** Where the numbers sit in a plot of `width` × `height` px, whose axis goes from `low` to `high`. */
export interface Scale {
  low: number;
  high: number;
  step: number;
  width: number;
  height: number;
  y: (value: number) => number;
}

/** The longest name under a chart before it is cut, and the least room between two names, in px: more where not all of them fit. */
const NAME = 96;
const GAP = 12;
const WIDE = 40;
/** How far the tip keeps from its point, in px. */
const OFFSET = 10;

/** A step of 1, 2, 2.5 or 5 × 10ⁿ that fits about `count` times into `range`; whole numbers get no part of one. */
function niceStep(range: number, count: number, whole: boolean): number {
  const raw = range / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step =
    ([1, 2, 2.5, 5].find((each) => each * power >= raw * (1 - 1e-9)) ?? 10) *
    power;
  return whole ? Math.max(1, Math.ceil(step)) : step;
}

/** Percent of a length, for a drawing that keeps its proportions where no script runs, such as on paper. */
const percent = (value: number, whole: number) => `${(value / whole) * 100}%`;

/** A chart of numbers over names: bars or lines on an axis, with the names under them, a legend for several series, a tip, and a table of the values for screen readers. */
export abstract class SwellAxesElement extends SwellPlotElement {
  static override styles = SwellPlotElement.styles + styles;
  static override template = `
    <div class="legend" aria-hidden="true"></div>
    <div class="chart">
      <div class="ticks" aria-hidden="true"></div>
      <div class="plot"><svg preserveAspectRatio="none" aria-hidden="true"></svg><div class="tip" aria-hidden="true" hidden></div></div>
      <div class="names" aria-hidden="true"></div>
      <p class="empty" hidden></p>
    </div>
    <div class="values"><table></table></div>`;
  static override properties = [...SwellPlotElement.properties, "series"];

  #series: SwellAxesElement["series"];
  #columns: Column[] = [];
  #names: string[] = [];
  #write: (value: number) => string = String;
  #size = "";
  readonly #resize =
    typeof ResizeObserver === "undefined"
      ? undefined
      : new ResizeObserver(() => {
          const { clientWidth, clientHeight } = this.plot;
          if (clientWidth && this.#size !== `${clientWidth}×${clientHeight}`)
            this.draw();
        });

  /** Several series over the same names, each with a `label` for the legend and a `value`: the field with its numbers, or a function of the record. They take the place of `value`; six have a color of their own. */
  get series():
    | readonly {
        label: string;
        value: string | ((row: any) => unknown);
      }[]
    | null
    | undefined {
    return this.#series;
  }

  set series(series) {
    this.#series = series;
    this.redraw();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.#resize?.observe(this.plot);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#resize?.disconnect();
  }

  /** The marks of the columns, as SVG, for `scale`. */
  protected abstract marks(columns: Column[], scale: Scale): string;

  /** The middle of a point, from the plot's start, and how far its marks reach to both sides, in px. */
  protected abstract spot(point: number, width: number): [number, number];

  /** How far apart the points are, in px. */
  protected abstract pitch(width: number): number;

  /** The least and the greatest number of the axis. */
  protected range(columns: Column[]): number[] {
    return columns.flatMap(({ values }) => values.map((value) => value ?? 0));
  }

  protected columns(rows: readonly object[]): Column[] {
    const given = this.#series?.filter(Boolean) ?? [];
    const series = given.length ? given : [{ label: "", value: this.value }];
    return series.map(({ label, value }, index) => ({
      key: seriesKey(index),
      label,
      values: rows.map((row) => readNumber(row, value)),
    }));
  }

  protected override draw(): void {
    const rows = this.records;
    const columns = this.columns(rows);
    const empty = !columns.some(({ values }) =>
      values.some((value) => value !== null),
    );
    this.#columns = empty ? [] : columns;
    this.#names = empty ? [] : rows.map(this.names());
    this.count = this.#names.length;
    this.#write = this.numbers();
    this.find(".chart").style.height = `${this.height}px`;
    this.showEmpty(empty);
    this.#drawLegend();
    this.#drawTable();
    const svg = this.find<SVGSVGElement>("svg");
    const names = this.find(".names");
    if (empty) {
      svg.replaceChildren();
      this.find(".ticks").replaceChildren();
      names.replaceChildren();
    } else {
      const scale = this.#drawAxis();
      svg.setAttribute("viewBox", `0 0 ${scale.width} ${scale.height}`);
      svg.innerHTML = this.#lines(scale) + this.marks(columns, scale);
      this.#drawNames(rows.map(this.names(true)), scale.width);
    }
    this.setPoints(this.count);
  }

  /** The numbers at the start of the chart; the widest one makes the room for them, so the plot is measured after them. */
  #drawAxis(): Scale {
    const { plot } = this;
    const numbers = this.range(this.#columns);
    const least = Math.min(0, ...numbers);
    const most = Math.max(0, ...numbers);
    const height = plot.clientHeight || this.height;
    const step = niceStep(
      most - least || 1,
      Math.min(5, Math.max(2, Math.floor(height / 40))),
      numbers.every(Number.isInteger),
    );
    const from = Math.floor(least / step + 1e-9);
    const to = Math.max(Math.ceil(most / step - 1e-9), from + 1);
    const [low, high] = [from * step, to * step];
    const y = (value: number) => (height * (high - value)) / (high - low);
    const write = this.numbers({ step, largest: Math.max(-low, high) });
    this.find(".ticks").replaceChildren(
      ...Array.from({ length: to - from + 1 }, (_, index) => {
        // Without the noise of a sum, such as 0.30000000000000004
        const value = Number(((from + index) * step).toPrecision(12));
        const tick = part("span", "", write(value));
        tick.style.top = percent(y(value), height);
        return tick;
      }),
    );
    const width = plot.clientWidth || 640;
    this.#size = `${plot.clientWidth}×${plot.clientHeight}`;
    return { low, high, step, width, height, y };
  }

  #lines({ low, high, step, width, y }: Scale): string {
    let lines = "";
    for (let value = low; value <= high + step / 2; value += step) {
      const zero = low < 0 && Math.abs(value) < step / 2;
      const at = Math.round(y(value) - 0.5) + 0.5;
      lines += `<line class="${zero ? "zero" : "grid"}" x2="${width}" y1="${at}" y2="${at}"/>`;
    }
    return lines;
  }

  /** All names where they fit without touching, or a few, evenly from the first; a long one is cut. */
  #drawNames(texts: string[], width: number): void {
    const names = this.find(".names");
    const labels = texts.map((text) => part("span", "", text));
    names.replaceChildren(...labels);
    const long = Math.min(
      Math.max(...labels.map((label) => label.offsetWidth)),
      NAME,
    );
    // The first name may reach under the numbers.
    const before = this.find(".ticks").offsetWidth;
    const pitch = this.pitch(width);
    /** How long every `step`th name can be without touching the next one. One that doesn't fit at an end moves inside, toward its neighbor. */
    const room = (step: number) => {
      const last = Math.floor((labels.length - 1) / step) * step;
      const left = before + this.spot(0, width)[0];
      const right = width - this.spot(last, width)[0];
      const between = step * pitch - GAP;
      return Math.min(
        between,
        (between + Math.min(left, right)) / 1.5,
        last > step ? Infinity : (between + left + right) / 2,
      );
    };
    let every = 1;
    if (room(1) < long)
      do every += 1;
      while (
        every < labels.length &&
        (room(every) < long || every * pitch - long < WIDE)
      );
    const longest = room(every);
    const shown = labels.flatMap((label, index) => {
      if (index % every) return [];
      label.style.maxWidth = `${longest}px`;
      return [[label, index] as const];
    });
    names.replaceChildren(...shown.map(([label]) => label));
    const widths = shown.map(([label]) => label.offsetWidth);
    shown.forEach(([label, index], at) => {
      const own = widths[at] as number;
      const [middle] = this.spot(index, width);
      const start = Math.max(-before, Math.min(middle - own / 2, width - own));
      label.style.insetInlineStart = percent(start, width);
    });
  }

  #drawLegend(): void {
    const named = this.#columns.filter(({ label }) => label);
    this.find(".legend").replaceChildren(
      ...(this.#columns.length > 1 ? named : []).map((column) => {
        const item = part("span", "", column.label);
        item.prepend(this.#key(column.key, column.before));
        return item;
      }),
    );
  }

  /** The square in the color of a series. */
  #key(key: string, before = false): HTMLElement {
    const mark = part("i", before ? "key before" : "key");
    mark.dataset.series = key;
    return mark;
  }

  #drawTable(): void {
    const columns = this.#columns;
    const cell = (tag: "th" | "td", text: string, scope?: string) => {
      const element = document.createElement(tag);
      element.textContent = text;
      if (scope) element.setAttribute("scope", scope);
      return element;
    };
    const row = (...cells: HTMLElement[]) => {
      const element = document.createElement("tr");
      element.append(...cells);
      return element;
    };
    const table = this.find("table");
    table.hidden = !columns.length;
    table.replaceChildren(
      row(
        document.createElement("td"),
        ...columns.map(({ label }) =>
          cell("th", label || this.accessibleName, "col"),
        ),
      ),
      ...this.#names.map((text, point) =>
        row(
          cell("th", text, "row"),
          ...columns.map(({ values }) =>
            cell("td", this.#written(values[point])),
          ),
        ),
      ),
    );
  }

  #written(value: number | null | undefined): string {
    return value === null || value === undefined ? NONE : this.#write(value);
  }

  protected override pointAt(event: MouseEvent): number | undefined {
    const box = this.plot.getBoundingClientRect();
    const x = this.rtl ? box.right - event.clientX : event.clientX - box.left;
    const [first] = this.spot(0, box.width);
    const point = Math.round((x - first) / this.pitch(box.width));
    return Math.max(0, Math.min(point, this.count - 1));
  }

  protected override reading(point: number): Reading {
    return {
      name: this.#names[point] ?? "",
      values: this.#columns.map(({ key, label, values }) => ({
        key,
        label,
        value: this.#written(values[point]),
      })),
    };
  }

  protected override mark(point: number | undefined): void {
    const svg = this.find<SVGSVGElement>("svg");
    const tip = this.find(".tip");
    svg.classList.toggle("pointing", point !== undefined);
    for (const on of svg.querySelectorAll(".on")) on.classList.remove("on");
    tip.hidden = point === undefined;
    if (point === undefined) return;
    for (const mark of svg.querySelectorAll(`[data-point="${point}"]`))
      mark.classList.add("on");
    const { name, values } = this.reading(point);
    tip.replaceChildren(
      part("div", "tip-name", name),
      ...values.map(({ key, label, value }, index) => {
        const row = part("div", "tip-row");
        if (values.length > 1)
          row.append(this.#key(key, this.#columns[index]?.before));
        row.append(part("span", "", label), part("b", "", value));
        return row;
      }),
    );
    // Beside the point, on the side with room, so it hides none of the point's marks.
    const width = this.plot.clientWidth;
    const [middle, reach] = this.spot(point, width);
    const after = middle + reach + OFFSET;
    const before = middle - reach - OFFSET - tip.offsetWidth;
    const start =
      after + tip.offsetWidth <= width
        ? after
        : before >= 0
          ? before
          : Math.max(
              0,
              Math.min(middle - tip.offsetWidth / 2, width - tip.offsetWidth),
            );
    tip.style.insetInlineStart = `${start}px`;
  }
}
