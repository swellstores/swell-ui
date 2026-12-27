import { defineElement } from "../../../runtime/define.ts";
import "../../core/button/button.ts";
import { NONE, part, readNumber, SwellChartElement } from "../chart.ts";
import styles from "./bar-list.css?inline";

/** The records without a `limit`. */
const LIMIT = 8;

/**
 * A bar list: names with their numbers, the largest first, each on a bar as long as its share of the largest, such as the best products. It grows with its records; those after `limit` show with a press on a button.
 * Give it `rows`, an array of plain objects, from a script. Name it with `aria-label`, such as `Best products`.
 *
 * @tag swell-bar-list
 * @attr {string} category - The field with the name of each bar, with dots for one inside, such as `customer.name`.
 * @attr {string} value - The field with the number of each bar. A record without one comes last.
 * @attr {number} limit - How many records it shows before the button; 8 by default.
 * @attr {string} more-label - The button that shows them all; `Show all` by default.
 * @attr {string} less-label - The same button afterwards; `Show less` by default.
 * @attr {string} empty - What it says without records; `Nothing here yet.` by default.
 * @attr {string} aria-label - The name of the list for screen readers.
 * @attr {string} aria-labelledby - The id of an element in the page that names the list in place of `aria-label`, such as its heading.
 */
export class SwellBarList extends SwellChartElement {
  static override styles = SwellChartElement.styles + styles;
  static override template = `
    <ul role="list"></ul>
    <p class="empty" hidden></p>
    <swell-button variant="secondary" appearance="plain" size="small" type="button" hidden></swell-button>`;
  static override observedAttributes = [
    ...SwellChartElement.observedAttributes,
    "limit",
    "more-label",
    "less-label",
  ];
  static override properties = [...SwellChartElement.properties, "limit"];

  #all = false;

  constructor() {
    super();
    this.find("swell-button").addEventListener("click", () => {
      this.#all = !this.#all;
      this.redraw();
    });
  }

  /** How many records it shows before the button. */
  get limit(): number {
    const limit = Number(this.getAttribute("limit"));
    return limit > 0 ? limit : LIMIT;
  }

  set limit(limit: number) {
    this.setAttribute("limit", String(limit));
  }

  protected override draw(): void {
    const name = this.names();
    const write = this.numbers();
    const rows = this.records
      .map((row) => ({ row, value: readNumber(row, this.value) }))
      .sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity) || 0);
    const most = rows[0]?.value ?? 0;
    const list = this.find("ul");
    list.hidden = !rows.length;
    list.classList.toggle("all", this.#all);
    list.replaceChildren(
      ...rows.map(({ row, value }, index) => {
        const item = part("li", index < this.limit ? "" : "more");
        const bar = part("span", "bar");
        const share = value && value > 0 ? value / most : 0;
        bar.hidden = !share;
        bar.style.width = `${share * 100}%`;
        item.append(
          bar,
          part("span", "name", name(row)),
          part("b", "", value === null ? NONE : write(value)),
        );
        return item;
      }),
    );
    this.showEmpty(!rows.length);
    const button = this.find("swell-button");
    button.hidden = rows.length <= this.limit;
    button.textContent = this.#all
      ? this.word("less-label", "Show less")
      : this.word("more-label", "Show all");
    button.setAttribute("aria-expanded", String(this.#all));
  }
}

defineElement("swell-bar-list", SwellBarList);

declare global {
  interface HTMLElementTagNameMap {
    "swell-bar-list": SwellBarList;
  }
}
