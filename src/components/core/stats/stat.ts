import { defineElement } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import { languageOf } from "../../../runtime/language.ts";
import styles from "./stat.css?inline";

/** The arrow says which way; screen readers read the change with its sign. */
const TEMPLATE = `<div class="label"></div><div class="row"><div class="value"><slot></slot></div><div class="change" hidden><span class="seen" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg><span></span></span><span class="said"></span></div></div><div class="note"></div>`;

/** Whether a stat's number has room for itself on one line. */
export function fits(stat: Element): boolean {
  const value = stat.shadowRoot?.querySelector(".value");
  return !value || value.scrollWidth <= value.clientWidth;
}

/**
 * A number with its name, how it changed, and a note under it: `Sales`, `$48,210`, `↑ 12%`, `1,284 orders`.
 * It draws no frame of its own, so it also sits in a card; several stand side by side in a `<swell-stats>`.
 *
 * @tag swell-stat
 * @slot - What stands in place of `value`, such as a number with a badge.
 * @attr {string} label - What the number is.
 * @attr {string | number} value - The number as it is read, such as `$48,210`.
 * @attr {number} change - How it changed, as a fraction, beside the value: `0.12` says 12% with an arrow up, `-0.4` says 40% with one down.
 * @attr {"up" | "down" | "none"} good - Which way is good news, green, and the other bad news, red: `up` by default; `down` for what should fall, such as late orders; `none` for neither.
 * @attr {string} note - A few quiet words under the value, such as `$43,040 the month before`.
 */
export class SwellStat extends SwellShadowElement {
  static override styles = styles;
  static override template = TEMPLATE;
  static override observedAttributes = [
    ...SwellShadowElement.observedAttributes,
    "label",
    "value",
    "change",
    "good",
    "note",
  ];

  override connectedCallback(): void {
    super.connectedCallback();
    // The language comes from the page around it.
    this.#sync();
  }

  protected override update(): void {
    if (this.isConnected) this.#sync();
  }

  #find(selector: string): HTMLElement {
    return this.shadowRoot?.querySelector(selector) as HTMLElement;
  }

  #sync() {
    this.#find(".label").textContent = this.getAttribute("label");
    this.#find("slot").textContent = this.getAttribute("value");
    const change = this.#find(".change");
    const by = parseFloat(this.getAttribute("change") ?? "");
    change.hidden = !Number.isFinite(by);
    if (!change.hidden) {
      // A small change shows a tenth of a percent, so 0.4% isn't 0%.
      const write = (signDisplay: "never" | "exceptZero") =>
        new Intl.NumberFormat(languageOf(this), {
          style: "percent",
          signDisplay,
          maximumFractionDigits: Math.abs(by) < 0.1 ? 1 : 0,
        }).format(by);
      this.#find(".seen span").textContent = write("never");
      this.#find(".said").textContent = write("exceptZero");
      const way = Math.abs(by) < 0.0005 ? "none" : by > 0 ? "up" : "down";
      const good = this.getAttribute("good") ?? "up";
      change.dataset.way = way;
      change.dataset.news =
        way === "none" || good === "none" ? "" : way === good ? "good" : "bad";
    }
    const note = this.#find(".note");
    note.textContent = this.getAttribute("note");
    note.hidden = !note.textContent;
  }
}

defineElement("swell-stat", SwellStat);

declare global {
  interface HTMLElementTagNameMap {
    "swell-stat": SwellStat;
  }
}
