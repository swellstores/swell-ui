import { resolveSetting } from "../../../runtime/config.ts";
import { defineElement, upgradeProperty } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import { groupLink } from "../../../runtime/link.ts";
import styles from "./select-option.css?inline";

/** What the select tells each of its options. */
interface OptionState {
  selected: boolean;
  disabled: boolean;
  /** The option is the first one on show, which draws no divider above it. */
  first: boolean;
}

/** What an option asks of its select. */
interface SelectLink {
  /** The user chose the option. */
  choose(option: SwellOptionElement): void;
  /** `option` joined or left the select, or its value or state changed. */
  refresh(option: SwellOptionElement): void;
}

/** A select, or a lookup's list, and its options. */
export const optionList = groupLink<
  SelectLink,
  SwellOptionElement,
  OptionState
>();

/** The states of a list's options, and of the field that holds the list, from the `select.list.appearance` setting. */
export const listStates = (): string[] =>
  resolveSetting("select.list", "appearance") === "menu" ? ["menu"] : [];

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
 * The element that holds the options links itself with `optionList.link` and applies their state with `optionList.sync`; one that shows their labels also watches their content, as a select does.
 *
 * @slot - The label of the option.
 * @slot start - Content before the label, such as an icon or an image; an svg is drawn 1px larger than the text, in the quiet color.
 * @attr {string} hint - A second line under the label.
 * @attr {boolean} disabled - Disables the option.
 * @cssstate disabled - The option is disabled.
 * @cssstate first - The option is the first one on show; it draws no divider above it.
 * @cssstate menu - The list lays out its options as a menu, as the `select.list.appearance` setting says.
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
    optionList.receive((option, state) => option.#apply(state));
  }

  #hint: HTMLElement;
  /** The link of the select the option last sat in, to tell it when the option leaves. */
  #link: SelectLink | undefined;
  #selected = false;

  constructor() {
    super();
    this.#hint = this.shadowRoot?.querySelector(".hint") as HTMLElement;
    // An empty start takes no room, so a label without one starts at the padding
    const start = this.shadowRoot?.querySelector(".start") as HTMLElement;
    const slot = start.querySelector("slot") as HTMLSlotElement;
    const syncStart = () => {
      start.hidden = slot.assignedNodes().length === 0;
    };
    slot.addEventListener("slotchange", syncStart);
    syncStart();
    this.addEventListener("click", () => optionList.linkOf(this)?.choose(this));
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
    this.#link = optionList.linkOf(this);
    this.#link?.refresh(this);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#link?.refresh(this);
    this.#link = undefined;
  }

  protected override update(name: string): void {
    if (name === "hint") {
      this.#hint.textContent = this.getAttribute("hint") ?? "";
      this.#hint.hidden = !this.#hint.textContent;
    } else if (name === "value" || name === "disabled" || name === "hidden")
      optionList.linkOf(this)?.refresh(this);
  }

  protected override extraStates(): string[] {
    return listStates();
  }

  #apply(state: OptionState) {
    this.#link = optionList.linkOf(this) ?? this.#link;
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
