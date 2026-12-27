import { defineElement, upgradeProperty } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import { CHECK, SwellTab, tabGroup } from "./tab.ts";
import styles from "./tabs.css?inline";

/**
 * Tabs: a set of `<swell-tab>` children, one of them chosen, with its content shown.
 * The group draws a tab list: a tab per child, named by its label. The arrows move between the tabs and Home and End to the ends; underlined and segmented tabs are chosen as the focus moves, steps with Enter or Space.
 * Vertical steps draw no tab list: each step is a heading with a button that opens it, and Tab moves between the buttons.
 *
 * @tag swell-tabs
 * @slot - The tabs, `<swell-tab>` elements.
 * @attr {string} value - The value of the chosen tab; the first tab that isn't disabled by default.
 * @attr {"underline" | "segmented" | "steps"} appearance - How the tabs are drawn: a line under the chosen tab, a track with a marker under it, or numbered steps joined by lines, each a check once done. `steps` is set with this attribute only; the `tabs.appearance` setting gives the default.
 * @attr {"horizontal" | "vertical"} orientation - How steps line up: in a row above the chosen step's content, by default, or one under another, each a heading with its content under it. Other appearances stay in a row.
 * @attr {number} level - The heading level of vertical steps, 1 to 6; 2 by default.
 * @attr {string} done-label - The word a screen reader hears after the label of a done step, in the host's language, such as `Completed`; the check shows it to the eye.
 * @attr {"xsmall" | "small" | "medium" | "large" | "xlarge"} size - How large the tabs are: they take the height and the text of a control of the size; `medium` by default.
 * @fires {CustomEvent<{ value: string }>} request - The user asks for another tab, by a press or an arrow, with its value in `detail.value`, before the group chooses it; it bubbles. Cancelling it keeps the choice. It fires for a disabled tab too, which stays unchosen, so a host can answer a press on a locked step, such as by checking the open one.
 * @fires change - The user chose another tab. A listener that cancels the click on a tab, also a framework's handler on the page, keeps the choice.
 * @csspart tab - Each tab.
 * @csspart chosen - The chosen tab, which is a `tab` too.
 * @cssstate underline - A line marks the chosen tab.
 * @cssstate segmented - The tabs share a track.
 * @cssstate steps - The tabs are numbered steps.
 * @cssstate vertical - The steps stand one under another.
 */
export class SwellTabs extends SwellShadowElement {
  static override group = "tabs";
  static override appearance = "tabs";
  static override appearances = ["steps"];
  static override styles = styles;
  static override template = `<div class="list" role="tablist"><span class="marker" aria-hidden="true"></span></div><slot></slot>`;
  static override observedAttributes = [
    ...SwellShadowElement.observedAttributes,
    "value",
    "aria-label",
    "orientation",
    "level",
    "done-label",
  ];

  #list: HTMLElement;
  #slot: HTMLSlotElement;
  /** The value chosen by the user or by script since the `value` attribute last changed, or `undefined` to follow the attribute. */
  #chosen: string | undefined;

  constructor() {
    super();
    const root = this.shadowRoot as ShadowRoot;
    this.#list = root.querySelector(".list") as HTMLElement;
    this.#slot = root.querySelector("slot") as HTMLSlotElement;
    this.#slot.addEventListener("slotchange", () => this.#sync());
    tabGroup.link(this, {
      refresh: () => this.#sync(),
      choose: (tab) => this.#choose(tab),
    });
    this.#list.addEventListener("click", this.#onClick);
    this.#list.addEventListener("keydown", this.#onKeyDown);
  }

  /** The value of the chosen tab. */
  get value(): string {
    return this.#selected(this.#tabs())?.value ?? "";
  }

  set value(value: string) {
    this.#chosen = String(value);
    this.#sync();
  }

  override connectedCallback(): void {
    upgradeProperty(this, "value");
    super.connectedCallback();
    this.#sync();
  }

  /** The orientation decides whether the group is vertical, a state of its own and of its tabs. */
  protected override update(name: string): void {
    if (name === "value") this.#chosen = undefined;
    if (name === "orientation") this.updateStates();
    else this.#sync();
  }

  /** The tabs take the group's appearance, so they follow it. */
  protected override updateStates(): void {
    super.updateStates();
    this.#sync();
  }

  /** Vertical steps draw no tab list: each step draws its heading. */
  protected override extraStates(): string[] {
    return this.#vertical ? ["vertical"] : [];
  }

  get #vertical(): boolean {
    // Steps come from the attribute only.
    return (
      this.getAttribute("orientation") === "vertical" &&
      this.getAttribute("appearance") === "steps"
    );
  }

  #tabs(): SwellTab[] {
    return this.#slot
      .assignedElements()
      .filter(
        (element): element is SwellTab =>
          element instanceof SwellTab && !element.hidden,
      );
  }

  /** The tab of the chosen value, else the first one that isn't disabled. */
  #selected(tabs: SwellTab[]): SwellTab | undefined {
    const value = this.#chosen ?? this.getAttribute("value");
    return (
      tabs.find((tab) => value !== null && tab.value === value) ??
      tabs.find((tab) => !tab.disabled)
    );
  }

  #buttons(): HTMLButtonElement[] {
    return [...this.#list.querySelectorAll<HTMLButtonElement>(".tab")];
  }

  /** Draws a tab per child, with a line between steps, and tells each child whether it is chosen. */
  #sync() {
    const tabs = this.#tabs();
    const selected = this.#selected(tabs);
    const buttons = this.#buttons();
    while (buttons.length > tabs.length) {
      const button = buttons.pop() as HTMLButtonElement;
      const line = button.previousElementSibling;
      if (line?.classList.contains("line")) line.remove();
      button.remove();
    }
    while (buttons.length < tabs.length) {
      if (buttons.length) {
        const line = document.createElement("span");
        line.className = "line";
        line.setAttribute("aria-hidden", "true");
        this.#list.append(line);
      }
      const button = document.createElement("button");
      button.type = "button";
      button.className = "tab";
      button.setAttribute("role", "tab");
      button.innerHTML = `<span class="node" aria-hidden="true"><span class="number"></span>${CHECK}</span><span class="label"></span><span class="count"></span><span class="done-label"></span>`;
      this.#list.append(button);
      buttons.push(button);
    }
    const doneLabel = this.getAttribute("done-label") ?? "";
    const stop =
      selected && !selected.disabled
        ? selected
        : tabs.find((tab) => !tab.disabled);
    tabs.forEach((tab, index) => {
      const button = buttons[index] as HTMLButtonElement;
      (button.querySelector(".label") as HTMLElement).textContent = tab.label;
      const count = tab.getAttribute("count");
      (button.querySelector(".count") as HTMLElement).textContent = count
        ? ` ${count}`
        : "";
      (button.querySelector(".number") as HTMLElement).textContent = tab.done
        ? ""
        : String(index + 1);
      button.toggleAttribute("data-done", tab.done);
      (button.querySelector(".done-label") as HTMLElement).textContent =
        tab.done ? ` ${doneLabel}` : "";
      button.setAttribute("aria-selected", String(tab === selected));
      button.setAttribute("part", tab === selected ? "tab chosen" : "tab");
      // An explicit tabindex keeps the tab in WebKit's Tab order, which skips native buttons as Safari does.
      button.tabIndex = tab === stop ? 0 : -1;
      if (tab.disabled) button.setAttribute("aria-disabled", "true");
      else button.removeAttribute("aria-disabled");
      const line = button.nextElementSibling;
      if (line?.classList.contains("line"))
        line.toggleAttribute("data-done", tab.done);
      if ("ariaControlsElements" in button)
        (
          button as unknown as { ariaControlsElements: Element[] }
        ).ariaControlsElements = [tab];
      tabGroup.sync(tab, {
        selected: tab === selected,
        vertical: this.#vertical,
        position: index + 1,
        last: index === tabs.length - 1,
        level: Math.min(
          Math.max(Number(this.getAttribute("level")) || 2, 1),
          6,
        ),
        doneLabel,
      });
    });
    const name = this.getAttribute("aria-label");
    if (name) this.#list.setAttribute("aria-label", name);
    else this.#list.removeAttribute("aria-label");
    const marker = this.#list.querySelector(".marker") as HTMLElement;
    marker.style.setProperty(
      "--marker-index",
      String(Math.max(selected ? tabs.indexOf(selected) : 0, 0)),
    );
    marker.style.setProperty(
      "--marker-count",
      String(Math.max(tabs.length, 1)),
    );
  }

  /** Asks the host with `request`, then chooses `tab` and tells the host with `change`, unless the request was cancelled or the tab is disabled. */
  #choose(tab: SwellTab | undefined) {
    if (!tab || tab === this.#selected(this.#tabs())) return;
    const request = new CustomEvent("request", {
      bubbles: true,
      cancelable: true,
      detail: { value: tab.value },
    });
    if (!this.dispatchEvent(request) || tab.disabled) return;
    this.#chosen = tab.value;
    this.#sync();
    this.dispatchEvent(new Event("change", { bubbles: true }));
  }

  #onClick = (event: MouseEvent) => {
    const button = (event.target as Element).closest(".tab");
    const tab =
      this.#tabs()[this.#buttons().indexOf(button as HTMLButtonElement)];
    // The choice comes after the click has reached every handler, so a framework's handler on the page can still cancel it.
    setTimeout(() => {
      if (!event.defaultPrevented && this.isConnected) this.#choose(tab);
    });
  };

  #onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const buttons = this.#buttons();
    const tabs = this.#tabs();
    const enabled = buttons.filter((_, index) => !tabs[index]?.disabled);
    const current = buttons.indexOf(event.target as HTMLButtonElement);
    const forward = getComputedStyle(this).direction === "rtl" ? -1 : 1;
    const step =
      event.key === "ArrowRight"
        ? forward
        : event.key === "ArrowLeft"
          ? -forward
          : 0;
    let next: HTMLButtonElement | undefined;
    if (event.key === "Home") next = enabled[0];
    else if (event.key === "End") next = enabled.at(-1);
    else if (step && current >= 0)
      // The next enabled tab in the arrow's direction, around the ends; from a disabled tab too.
      for (let offset = 1; offset <= buttons.length && !next; offset++) {
        const index =
          (((current + step * offset) % buttons.length) + buttons.length) %
          buttons.length;
        const candidate = buttons[index];
        if (candidate && enabled.includes(candidate)) next = candidate;
      }
    if (!next) return;
    event.preventDefault();
    next.focus();
    if (!this.matches(":state(steps)"))
      this.#choose(tabs[buttons.indexOf(next)]);
  };
}

defineElement("swell-tabs", SwellTabs);

declare global {
  interface HTMLElementTagNameMap {
    "swell-tabs": SwellTabs;
  }
}
