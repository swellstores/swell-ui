import { resolveSetting } from "../../../runtime/config.ts";
import { defineElement, upgradeProperty } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import { groupLink } from "../../../runtime/link.ts";
import { SETTINGS } from "../../../runtime/tokens.generated.ts";
import styles from "./radio-option.css?inline";

/** What the group tells each of its options. */
interface OptionState {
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
interface GroupLink {
  /** The user chose the option. */
  choose(option: SwellRadioOption): void;
  /** The options or their values changed. */
  refresh(): void;
}

/** A radio group and its options. */
export const radioGroup = groupLink<GroupLink, SwellRadioOption, OptionState>();

/** The positions of the circle, from the `radio.indicator.position` setting. */
const POSITIONS = SETTINGS["radio.indicator.position"]?.values ?? [];

const TEMPLATE = `
  <div class="frame">
    <div class="row">
      <div class="radio" role="radio" aria-checked="false" aria-labelledby="label end">
        <span class="indicator" aria-hidden="true"><svg class="check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></span>
        <span class="start"><slot name="start"></slot></span>
        <span class="text">
          <span class="label" id="label"><slot></slot></span>
          <span class="hint" id="hint" hidden></span>
        </span>
        <span class="end" id="end"><slot name="end"></slot></span>
      </div>
    </div>
    <div class="details"><div><div class="content"><slot name="details"></slot></div></div></div>
  </div>`;

/**
 * One option of a radio group. It lives only as a direct child of `<swell-radio>`, which holds the choice.
 * In a segmented group and as a button an option shows its `start` and its label; its hint, `end` and `details` are not drawn.
 * An option with the `hidden` attribute is left out of its group.
 *
 * @tag swell-radio-option
 * @slot - The label of the option.
 * @slot start - Content before the label, such as an icon or a logo; decoration, left out of the option's name.
 * @slot end - Content at the end of the row, such as a price or logos.
 * @slot details - Content shown while the option is chosen, such as card fields. While hidden it stays in the page and in the form: render it only while the option is chosen, or disable its fields. Content of no height, margins included, takes no room in the option.
 * @attr {string} value - The value the group takes when the option is chosen; `on` by default.
 * @attr {string} hint - Help text under the label.
 * @attr {boolean} disabled - Disables the option.
 * @cssstate plain - The group draws its options plain: the circle and the label.
 * @cssstate outline - The group draws each option in a frame.
 * @cssstate segmented - The group draws its options as segments of one track.
 * @cssstate button - The group draws each option as a button.
 * @cssstate start - The circle sits at the start of the row.
 * @cssstate end - The circle sits at the end of the row.
 * @cssstate checked - The option is chosen.
 * @cssstate disabled - The option or its group is disabled.
 * @cssstate invalid - The group is invalid.
 * @cssstate start-content - The option has content in its `start` slot.
 * @cssstate details - The option has content in its `details` slot.
 * @cssstate details-empty - The option's `details` content has no height, such as an iframe that draws nothing: the option measures as one without details, and the content stays laid out.
 * @cssstate focused - The option's radio has the keyboard focus.
 */
export class SwellRadioOption extends SwellShadowElement {
  static override group = "radio";
  static override appearance = "radio";
  static override appearances = ["segmented", "button"];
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
    "hidden",
  ];

  static {
    radioGroup.receive((option, state) => option.#apply(state));
  }

  #radio: HTMLElement;
  #hint: HTMLElement;
  #details: HTMLSlotElement;
  #content: HTMLElement;
  /** Marks whether the `details` content has no height; it reports right after `observe()` too, before the next paint. A document without `ResizeObserver`, such as jsdom, has none. */
  #contentSize =
    typeof ResizeObserver === "undefined"
      ? undefined
      : new ResizeObserver(([entry]) => {
          if (entry?.contentRect.height === 0)
            this.internals.states.add("details-empty");
          else this.internals.states.delete("details-empty");
        });
  #start: HTMLSlotElement;
  /** The link of the group the option last sat in, to tell it when the option leaves. */
  #link: GroupLink | undefined;
  #checked = false;

  constructor() {
    super();
    const root = this.shadowRoot as ShadowRoot;
    this.#radio = root.querySelector(".radio") as HTMLElement;
    this.#hint = root.querySelector(".hint") as HTMLElement;
    root
      .querySelector(".row")
      ?.addEventListener("click", () => radioGroup.linkOf(this)?.choose(this));
    this.#details = root.querySelector(
      'slot[name="details"]',
    ) as HTMLSlotElement;
    this.#details.addEventListener("slotchange", () => this.#syncSlots());
    this.#content = root.querySelector(".content") as HTMLElement;
    this.#start = root.querySelector('slot[name="start"]') as HTMLSlotElement;
    this.#start.addEventListener("slotchange", () => this.#syncSlots());
    this.#radio.addEventListener("focus", () => {
      if (this.#radio.matches(":focus-visible"))
        this.internals.states.add("focused");
    });
    this.#radio.addEventListener("blur", () =>
      this.internals.states.delete("focused"),
    );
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
    this.#syncSlots();
    this.#contentSize?.observe(this.#content);
    this.#link = radioGroup.linkOf(this);
    this.#link?.refresh();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#contentSize?.disconnect();
    this.#link?.refresh();
    this.#link = undefined;
  }

  protected override appearanceSource(): Element {
    return radioGroup.groupOf(this) ?? this;
  }

  /** The circle's position: the group's `indicator-position`, else the setting. */
  protected override extraStates(): string[] {
    const own = radioGroup.groupOf(this)?.getAttribute("indicator-position");
    if (own && POSITIONS.includes(own)) return [own];
    return [resolveSetting("radio.indicator", "position") ?? "start"];
  }

  protected override update(name: string): void {
    if (name === "hint") {
      this.#hint.textContent = this.getAttribute("hint") ?? "";
      this.#hint.hidden = !this.#hint.textContent;
      if (this.#hint.hidden) this.#radio.removeAttribute("aria-describedby");
      else this.#radio.setAttribute("aria-describedby", "hint");
    } else if (name === "value" || name === "disabled" || name === "hidden")
      radioGroup.linkOf(this)?.refresh();
  }

  /** Marks whether the option has `start` and `details` content; on connect too, since `slotchange` comes after the current task. */
  #syncSlots() {
    for (const [name, slot] of [
      ["details", this.#details],
      ["start-content", this.#start],
    ] as const) {
      if (slot.assignedNodes().length > 0) this.internals.states.add(name);
      else this.internals.states.delete(name);
    }
  }

  #apply(state: OptionState) {
    this.#link = radioGroup.linkOf(this) ?? this.#link;
    this.#checked = state.checked;
    this.updateStates();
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
