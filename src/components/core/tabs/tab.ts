import { defineElement, upgradeProperty } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import styles from "./tab.css?inline";

/** What the group tells a tab. */
export interface TabState {
  selected: boolean;
  /** The tab is a step of vertical steps, which draws its own heading. */
  vertical: boolean;
  /** The tab's place in its group, from 1. */
  position: number;
  last: boolean;
  /** The heading level of a vertical step. */
  level: number;
  /** The word that follows the label of a done step for screen readers. */
  doneLabel: string;
}

/** What a tab asks of its group. */
export interface TabsLink {
  refresh(): void;
  choose(tab: SwellTab): void;
}

const groups = new WeakMap<Element, TabsLink>();

/** Lets `group` hear when one of its tabs changes or a step's button is pressed. */
export function linkTabs(group: Element, link: TabsLink): void {
  groups.set(group, link);
}

let apply: (tab: SwellTab, state: TabState) => void;

/** Applies the group's state to a tab. */
export function syncTab(tab: SwellTab, state: TabState): void {
  apply(tab, state);
}

export const CHECK = `<svg class="check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`;

/** The step's button has an explicit tabindex, so WebKit's Tab, which skips native buttons as Safari does, reaches it. */
const TEMPLATE = `<span class="node" aria-hidden="true"><span class="number"></span>${CHECK}</span><span class="line" aria-hidden="true"></span><div class="head"><div class="heading" role="heading"><button type="button" class="toggle" id="toggle" tabindex="0" aria-controls="content"><span class="label"></span><span class="done-label"></span></button></div><slot name="end"></slot></div><div class="summary"><slot name="summary"></slot></div><div class="content" id="content"><div class="clip"><slot></slot></div></div>`;

/**
 * A tab of a `<swell-tabs>` group: its label and its content, shown while it is chosen.
 * In a tab list the group draws the tab and the element is its panel, named by the label; `role="tabpanel"` and that name count as the kit's.
 * A step of vertical steps draws its own heading at the group's level, holding a button that opens it, tells whether it is open and controls its content under the heading.
 *
 * @tag swell-tab
 * @slot - The content, shown while the tab is chosen.
 * @slot summary - Vertical steps: content under the heading while the step is closed, such as what a done step holds or what a step that isn't open yet will ask.
 * @slot end - Vertical steps: content beside the heading, such as a link that opens a done step or a note.
 * @attr {string} value - The group's value while the tab is chosen; the label by default.
 * @attr {string} label - The text of the tab or of the step's heading.
 * @attr {boolean} done - Marks a step as done: its number becomes a check, and the line to the next step fills.
 * @attr {boolean} disabled - The tab can't be chosen, such as a step that isn't open yet.
 * @cssstate selected - The tab is chosen.
 * @cssstate vertical - The tab is a step of vertical steps.
 * @cssstate last - The tab is the last of its group, so a vertical step draws no line to a next one.
 */
export class SwellTab extends SwellShadowElement {
  static override group = "tabs";
  static override appearance = "tabs";
  static override appearances = ["steps"];
  static override styles = styles;
  static override template = TEMPLATE;
  static override observedAttributes = [
    ...SwellShadowElement.observedAttributes,
    "value",
    "label",
    "done",
    "disabled",
    "hidden",
  ];

  static {
    apply = (tab, state) => tab.#apply(state);
  }

  #state: TabState = {
    selected: false,
    vertical: false,
    position: 1,
    last: true,
    level: 2,
    doneLabel: "",
  };
  /** The name the tab gave its panel, so a name of the host's own stays. */
  #name: string | undefined;

  constructor() {
    super();
    this.#part("toggle").addEventListener("click", (event) => {
      // The choice comes after the click has reached every handler, so a framework's handler on the page can still cancel it.
      setTimeout(() => {
        const group = this.parentElement;
        if (!event.defaultPrevented && group && this.isConnected)
          groups.get(group)?.choose(this);
      });
    });
  }

  get value(): string {
    return this.getAttribute("value") ?? this.label;
  }

  set value(value: string) {
    this.setAttribute("value", value);
  }

  get label(): string {
    return this.getAttribute("label") ?? "";
  }

  set label(value: string) {
    this.setAttribute("label", value);
  }

  get done(): boolean {
    return this.hasAttribute("done");
  }

  set done(value: boolean) {
    this.toggleAttribute("done", Boolean(value));
  }

  get disabled(): boolean {
    return this.hasAttribute("disabled");
  }

  set disabled(value: boolean) {
    this.toggleAttribute("disabled", Boolean(value));
  }

  override connectedCallback(): void {
    for (const name of ["value", "label", "done", "disabled"])
      upgradeProperty(this, name);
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
    const { selected, vertical, last } = this.#state;
    return [
      ...(selected ? ["selected"] : []),
      ...(vertical ? ["vertical"] : []),
      ...(last ? ["last"] : []),
    ];
  }

  #part(id: string): HTMLElement {
    return this.shadowRoot?.getElementById(id) as HTMLElement;
  }

  #refreshGroup() {
    const parent = this.parentElement;
    if (parent) groups.get(parent)?.refresh();
  }

  #apply(state: TabState) {
    this.#state = state;
    this.updateStates();
    const { selected, vertical, position, level, doneLabel } = state;
    const root = this.shadowRoot as ShadowRoot;
    (root.querySelector(".number") as HTMLElement).textContent = this.done
      ? ""
      : String(position);
    const toggle = this.#part("toggle");
    (toggle.querySelector(".label") as HTMLElement).textContent = this.label;
    (toggle.querySelector(".done-label") as HTMLElement).textContent = this.done
      ? ` ${doneLabel}`
      : "";
    toggle.setAttribute("aria-expanded", String(selected));
    // The open step stays open: its button opens it only.
    if (this.disabled || selected) toggle.setAttribute("aria-disabled", "true");
    else toggle.removeAttribute("aria-disabled");
    (root.querySelector(".heading") as HTMLElement).setAttribute(
      "aria-level",
      String(level),
    );
    this.#part("content").inert = vertical && !selected;
    this.#syncPanel(!vertical);
  }

  /** In a tab list the element is the panel, with the label as its name; a role or a name of the host's own stays. */
  #syncPanel(panel: boolean) {
    if (panel && !this.hasAttribute("role"))
      this.setAttribute("role", "tabpanel");
    else if (!panel && this.getAttribute("role") === "tabpanel")
      this.removeAttribute("role");
    const name = this.getAttribute("aria-label");
    if (name !== null && name !== this.#name) return;
    if (panel) {
      this.#name = this.label;
      this.setAttribute("aria-label", this.#name);
    } else {
      this.#name = undefined;
      this.removeAttribute("aria-label");
    }
  }
}

defineElement("swell-tab", SwellTab);

declare global {
  interface HTMLElementTagNameMap {
    "swell-tab": SwellTab;
  }
}
