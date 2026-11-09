import { defineElement, upgradeProperty } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import styles from "./select-option.css?inline";

/** What the select tells each of its options. */
export interface OptionState {
  selected: boolean;
  disabled: boolean;
  /** The option is the first one on show, which draws no divider above it. */
  first: boolean;
}

/** What an option asks of its select. */
export interface SelectLink {
  /** The user chose the option. */
  choose(option: SwellOptionElement): void;
  /** `option` joined or left the select, or its value, state or content changed. */
  refresh(option: SwellOptionElement): void;
}

const links = new WeakMap<Element, SelectLink>();

/** Registers a select, so the options among its children can reach it. */
export function linkSelect(select: HTMLElement, link: SelectLink): void {
  links.set(select, link);
}

/** The select of an option: its parent, when the parent is a select. */
export function selectOf(option: Element): HTMLElement | undefined {
  const parent = option.parentElement;
  return parent && links.has(parent) ? parent : undefined;
}

let apply: (option: SwellOptionElement, state: OptionState) => void;

/** Applies the select's state to an option. */
export function syncOption(
  option: SwellOptionElement,
  state: OptionState,
): void {
  apply(option, state);
}

const CHECK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`;

const TEMPLATE = `
  <span class="start"><slot name="start"></slot></span>
  <span class="text">
    <span class="label"><slot></slot></span>
    <span class="hint" hidden></span>
  </span>
  <span class="check" aria-hidden="true">${CHECK}</span>`;

/**
 * An option of a list: its label, a `start` before it and a hint under it, with the look of the list's rows.
 * The element that holds the options links itself with `linkSelect` and applies their state with `syncOption`.
 *
 * @slot - The label of the option.
 * @slot start - Content before the label, such as an icon or an image; an svg is drawn 1px larger than the text, in the quiet color.
 * @attr {string} hint - A second line under the label.
 * @attr {boolean} disabled - Disables the option.
 * @cssstate disabled - The option is disabled.
 * @cssstate first - The option is the first one on show; it draws no divider above it.
 */
export abstract class SwellOptionElement extends SwellShadowElement {
  static override styles = styles;
  static override template = TEMPLATE;
  static override observedAttributes = [
    ...SwellShadowElement.observedAttributes,
    "value",
    "hint",
    "disabled",
    "hidden",
  ];
  /** Whether the option takes the focus itself; a lookup's options leave it in the field. */
  static focusable = true;

  static {
    apply = (option, state) => option.#apply(state);
  }

  #hint: HTMLElement;
  /** The link of the select the option last sat in, to tell it when the option leaves. */
  #link: SelectLink | undefined;
  #selected = false;
  /** Watches the option's content; its own attributes are the select's to set. */
  #observer = new MutationObserver((records) => {
    if (
      records.some(
        (record) => record.type !== "attributes" || record.target !== this,
      )
    )
      this.#currentLink()?.refresh(this);
  });

  constructor() {
    super();
    this.#hint = this.shadowRoot?.querySelector(".hint") as HTMLElement;
    this.addEventListener("click", () => this.#currentLink()?.choose(this));
  }

  /** Whether the option is chosen; the select sets it. */
  get selected(): boolean {
    return this.#selected;
  }

  /** The text of the option's label: its text and its elements outside a named slot, without the comments a framework leaves. */
  get label(): string {
    return [...this.childNodes]
      .filter((node) =>
        node instanceof Element
          ? !node.hasAttribute("slot")
          : node.nodeType === Node.TEXT_NODE,
      )
      .map((node) => node.textContent)
      .join("")
      .replace(/\s+/g, " ")
      .trim();
  }

  get value(): string {
    return this.getAttribute("value") ?? this.label;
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
    if (!this.hasAttribute("role")) this.setAttribute("role", "option");
    if (
      (this.definition as typeof SwellOptionElement).focusable &&
      !this.hasAttribute("tabindex")
    )
      this.setAttribute("tabindex", "-1");
    if (!this.hasAttribute("aria-selected"))
      this.setAttribute("aria-selected", "false");
    super.connectedCallback();
    this.#observer.observe(this, {
      childList: true,
      characterData: true,
      attributes: true,
      subtree: true,
    });
    this.#link = this.#currentLink();
    this.#link?.refresh(this);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#observer.disconnect();
    this.#link?.refresh(this);
    this.#link = undefined;
  }

  protected override update(name: string): void {
    if (name === "hint") {
      this.#hint.textContent = this.getAttribute("hint") ?? "";
      this.#hint.hidden = !this.#hint.textContent;
    } else if (name === "value" || name === "disabled" || name === "hidden")
      this.#currentLink()?.refresh(this);
  }

  /** The link of the select the option sits in now; looked up on use, since the select may be defined after the option connected. */
  #currentLink(): SelectLink | undefined {
    const select = selectOf(this);
    return select ? links.get(select) : undefined;
  }

  #apply(state: OptionState) {
    this.#link = this.#currentLink() ?? this.#link;
    this.#selected = state.selected;
    this.setAttribute("aria-selected", String(state.selected));
    if (state.disabled) this.setAttribute("aria-disabled", "true");
    else this.removeAttribute("aria-disabled");
    for (const [name, on] of [
      ["selected", state.selected],
      ["disabled", state.disabled],
      ["first", state.first],
    ] as const) {
      if (on) this.internals.states.add(name);
      else this.internals.states.delete(name);
    }
  }
}

/**
 * One option of a select. It lives only as a direct child of `<swell-select>`, which holds the choice.
 *
 * @tag swell-select-option
 * @attr {string} value - The value the select takes when the option is chosen; the option's label by default.
 * @cssstate selected - The option is chosen.
 */
export class SwellSelectOption extends SwellOptionElement {}

defineElement("swell-select-option", SwellSelectOption);

declare global {
  interface HTMLElementTagNameMap {
    "swell-select-option": SwellSelectOption;
  }
}
