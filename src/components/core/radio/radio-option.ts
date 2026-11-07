import { defineElement, upgradeProperty } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import styles from "./radio-option.css?inline";

/** What the group tells each of its options. */
export interface OptionState {
  checked: boolean;
  /** The option is the group's Tab stop. */
  tabbable: boolean;
  disabled: boolean;
  invalid: boolean;
  /** The option's place in its group, from 1. */
  position: number;
  size: number;
}

/** What an option asks of its group. */
export interface GroupLink {
  /** The user chose the option. */
  choose(option: SwellRadioOption): void;
  /** The options or their values changed. */
  refresh(): void;
}

const links = new WeakMap<Element, GroupLink>();

/** Registers a radio group, so the options among its children can reach it. */
export function linkGroup(group: HTMLElement, link: GroupLink): void {
  links.set(group, link);
}

/** The group of an option: its parent, when the parent is a radio group. */
export function groupOf(option: Element): HTMLElement | undefined {
  const parent = option.parentElement;
  return parent && links.has(parent) ? parent : undefined;
}

let apply: (option: SwellRadioOption, state: OptionState) => void;

/** Applies the group's state to an option. */
export function syncOption(option: SwellRadioOption, state: OptionState): void {
  apply(option, state);
}

const TEMPLATE = `
  <div class="frame">
    <div class="row">
      <div class="radio" role="radio" aria-checked="false" aria-labelledby="label end">
        <span class="indicator" aria-hidden="true"></span>
        <span class="text">
          <span class="label" id="label"><slot></slot></span>
          <span class="hint" id="hint" hidden></span>
        </span>
        <span class="end" id="end"><slot name="end"></slot></span>
      </div>
    </div>
    <div class="details"><div><slot name="details"></slot></div></div>
  </div>`;

/**
 * One option of a radio group. It lives only as a direct child of `<swell-radio>`, which holds the choice.
 *
 * @tag swell-radio-option
 * @slot - The label of the option.
 * @slot end - Content at the end of the row, such as a price or logos.
 * @slot details - Content shown while the option is chosen, such as card fields.
 * @attr {string} value - The value the group takes when the option is chosen; `on` by default.
 * @attr {string} hint - Help text under the label.
 * @attr {boolean} disabled - Disables the option.
 */
export class SwellRadioOption extends SwellShadowElement {
  static override group = "radio";
  static override styles = styles;
  static override template = TEMPLATE;
  static override shadowOptions: ShadowRootInit = {
    mode: "open",
    delegatesFocus: true,
  };
  static override observedAttributes = [
    ...SwellShadowElement.observedAttributes,
    "value",
    "hint",
    "disabled",
  ];

  static {
    apply = (option, state) => option.#apply(state);
  }

  #radio: HTMLElement;
  #hint: HTMLElement;
  #link: GroupLink | undefined;
  #checked = false;

  constructor() {
    super();
    const root = this.shadowRoot as ShadowRoot;
    this.#radio = root.querySelector(".radio") as HTMLElement;
    this.#hint = root.querySelector(".hint") as HTMLElement;
    root
      .querySelector(".row")
      ?.addEventListener("click", () => this.#link?.choose(this));
  }

  /** Whether the option is chosen; the group sets it. */
  get checked(): boolean {
    return this.#checked;
  }

  get value(): string {
    return this.getAttribute("value") ?? "on";
  }

  set value(value: string) {
    this.setAttribute("value", value);
  }

  get disabled(): boolean {
    return this.hasAttribute("disabled");
  }

  set disabled(value: boolean) {
    this.toggleAttribute("disabled", Boolean(value));
  }

  override connectedCallback(): void {
    upgradeProperty(this, "value");
    upgradeProperty(this, "disabled");
    super.connectedCallback();
    const group = groupOf(this);
    this.#link = group ? links.get(group) : undefined;
    this.#link?.refresh();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#link?.refresh();
    this.#link = undefined;
  }

  protected override update(name: string): void {
    if (name === "hint") {
      this.#hint.textContent = this.getAttribute("hint") ?? "";
      this.#hint.hidden = !this.#hint.textContent;
      if (this.#hint.hidden) this.#radio.removeAttribute("aria-describedby");
      else this.#radio.setAttribute("aria-describedby", "hint");
    } else if (name === "value" || name === "disabled") this.#link?.refresh();
  }

  #apply(state: OptionState) {
    this.#checked = state.checked;
    const radio = this.#radio;
    radio.setAttribute("aria-checked", String(state.checked));
    radio.setAttribute("aria-posinset", String(state.position));
    radio.setAttribute("aria-setsize", String(state.size));
    if (state.disabled) {
      radio.setAttribute("aria-disabled", "true");
      radio.removeAttribute("tabindex");
    } else {
      radio.removeAttribute("aria-disabled");
      radio.tabIndex = state.tabbable ? 0 : -1;
    }
    for (const [name, on] of [
      ["checked", state.checked],
      ["disabled", state.disabled],
      ["invalid", state.invalid],
    ] as const) {
      if (on) this.internals.states.add(name);
      else this.internals.states.delete(name);
    }
  }
}

defineElement("swell-radio-option", SwellRadioOption);

declare global {
  interface HTMLElementTagNameMap {
    "swell-radio-option": SwellRadioOption;
  }
}
