import { defineElement } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import styles from "./tab.css?inline";

/** What the group tells a tab. */
export interface TabState {
  selected: boolean;
}

const groups = new WeakMap<Element, () => void>();

/** Lets `group` hear when one of its tabs changes. */
export function linkTabs(group: Element, refresh: () => void): void {
  groups.set(group, refresh);
}

let apply: (tab: SwellTab, state: TabState) => void;

/** Applies the group's state to a tab. */
export function syncTab(tab: SwellTab, state: TabState): void {
  apply(tab, state);
}

/**
 * A tab of a `<swell-tabs>` group: its label and its content, shown while it is chosen.
 * In a tab list the group draws the tab and the element is its panel, named by the label; `role="tabpanel"` and that name count as the kit's.
 *
 * @tag swell-tab
 * @slot - The content, shown while the tab is chosen.
 * @attr {string} value - The group's value while the tab is chosen; the label by default.
 * @attr {string} label - The text of the tab.
 * @attr {boolean} done - Marks a step as done: its number becomes a check.
 * @attr {boolean} disabled - The tab can't be chosen, such as a step that isn't open yet.
 * @cssstate selected - The tab is chosen.
 */
export class SwellTab extends SwellShadowElement {
  static override group = "tabs";
  static override appearance = "tabs";
  static override appearances = ["steps"];
  static override styles = styles;
  static override template = `<div class="content"><slot></slot></div>`;
  static override observedAttributes = [
    ...SwellShadowElement.observedAttributes,
    "value",
    "label",
    "done",
    "disabled",
  ];

  static {
    apply = (tab, state) => tab.#apply(state);
  }

  #selected = false;
  /** The name the tab gave its panel, so a name of the host's own stays. */
  #name: string | undefined;

  get value(): string {
    return this.getAttribute("value") ?? this.label;
  }

  get label(): string {
    return this.getAttribute("label") ?? "";
  }

  get done(): boolean {
    return this.hasAttribute("done");
  }

  get disabled(): boolean {
    return this.hasAttribute("disabled");
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.#refreshGroup();
  }

  protected override update(): void {
    this.#refreshGroup();
  }

  /** The group's appearance is the tab's. */
  protected override appearanceSource(): Element {
    const parent = this.parentElement;
    return parent?.localName === "swell-tabs" ? parent : this;
  }

  protected override extraStates(): string[] {
    return this.#selected ? ["selected"] : [];
  }

  #refreshGroup() {
    const parent = this.parentElement;
    if (parent) groups.get(parent)?.();
  }

  #apply({ selected }: TabState) {
    this.#selected = selected;
    this.updateStates();
    if (!this.hasAttribute("role")) this.setAttribute("role", "tabpanel");
    const name = this.getAttribute("aria-label");
    if (name === null || name === this.#name) {
      this.#name = this.label;
      this.setAttribute("aria-label", this.#name);
    }
  }
}

defineElement("swell-tab", SwellTab);

declare global {
  interface HTMLElementTagNameMap {
    "swell-tab": SwellTab;
  }
}
