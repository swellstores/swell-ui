import { defineElement } from "../../../runtime/define.ts";
import { follow, place } from "../../../runtime/popup.ts";
import inputStyles from "../input/input.css?inline";
import { SwellInput } from "../input/input.ts";
import { linkSelect, syncOption } from "../select/select-option.ts";
import { ownId } from "./lookup-list.ts";
import { activate, SwellLookupOption } from "./lookup-option.ts";
import styles from "./lookup.css?inline";

/** A CSS time, such as `250ms` or `0.25s`, in milliseconds. */
const milliseconds = (time: string) =>
  parseFloat(time) * (time.trim().endsWith("ms") ? 1 : 1000) || 0;

/** The popup in the shadow root: the host's list, then its action. */
const POPUP = `<div part="list" popover="manual"><slot></slot><slot name="action"></slot></div>`;

/**
 * A text field with suggestions: a combobox in ARIA terms. The host loads the suggestions, such as addresses,
 * and puts them into a `<swell-lookup-list>` child as `<swell-lookup-option>` elements; the field shows them under itself.
 * It is a `<swell-input>` in everything else: its native input stays in light DOM, so autofill works as in any field.
 *
 * The list opens while the user types and it has something to show, and closes on a choice, on Escape and when the focus leaves the field.
 * Choosing a suggestion clicks it. After the click, unless a handler prevented its default, the field writes the suggestion's label
 * into the input and fires `input`, with `inputType` `insertReplacementText`, and `change`; the list stays closed until the user types again.
 *
 * @tag swell-lookup
 * @slot - The list of suggestions, a `<swell-lookup-list>`; while it is there, the input is a combobox.
 * @slot action - A row at the end of the list, such as a `<button type="button">` that opens a manual form; the list opens for it alone, and a click on it closes the list.
 * @csspart list - The popup that holds the list and the action.
 */
export class SwellLookup extends SwellInput {
  // The input's stylesheet starts every selector with its tag, so the lookup takes it with its own tag.
  static override styles =
    inputStyles.replaceAll("swell-input", "swell-lookup") + styles;
  static override prefix = "swell-lookup";
  static override template = SwellInput.template + POPUP;

  #control: HTMLInputElement | undefined;
  #label: HTMLElement | undefined;
  #frame: HTMLElement;
  #popup: HTMLElement;
  /** The list the options report their changes through. */
  #linked: Element | undefined;
  #scheduled = false;
  /** Whether the user typed since the list last closed: only typing opens it. */
  #wanted = false;
  /** Set while the field fires its own `input` for a choice, which isn't typing. */
  #writing = false;
  #open = false;
  #unfollow: (() => void) | undefined;
  /** The suggestion the keyboard points at, while the focus stays in the input. */
  #active: SwellLookupOption | undefined;

  constructor() {
    super();
    const root = this.shadowRoot as ShadowRoot;
    this.#frame = root.querySelector('[part="frame"]') as HTMLElement;
    this.#popup = root.querySelector('[part="list"]') as HTMLElement;
    for (const slot of this.#popup.querySelectorAll("slot"))
      slot.addEventListener("slotchange", () => this.#schedule());
    // A host may hide or show the action or a suggestion instead of removing it.
    new MutationObserver(() => this.#schedule()).observe(this, {
      attributes: true,
      attributeFilter: ["hidden"],
      subtree: true,
    });
    // A press anywhere in the popup keeps the focus, and the caret, in the input.
    this.#popup.addEventListener("mousedown", (event) =>
      event.preventDefault(),
    );
    this.addEventListener("click", this.#onClick);
    this.addEventListener("focusout", this.#onFocusOut);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    // A popover that leaves the page closes by itself, without `beforetoggle` in Firefox and WebKit.
    this.#wanted = false;
    this.#show(false);
  }

  protected override setUpControl(control: HTMLInputElement): void {
    // Enter on a suggestion chooses it before the input's implicit submission sees the key.
    control.addEventListener("keydown", this.#onKeyDown);
    super.setUpControl(control);
    this.#control = control;
    control.addEventListener("input", () => {
      if (this.#writing) return;
      this.#wanted = true;
      this.#point(undefined);
      this.#update();
    });
  }

  protected override render(): void {
    super.render();
    const control = this.#control as HTMLInputElement;
    this.#label = this.querySelector(
      ":scope > .swell-lookup-label",
    ) as HTMLElement;
    this.#label.id = `${control.id}-label`;
    this.#sync();
  }

  protected override update(name: string): void {
    super.update(name);
    if (name === "disabled" || name === "readonly") this.#update();
  }

  /** The host's list: a direct child, upgraded or not. */
  #list(): HTMLElement | undefined {
    return [...this.children].find(
      (child): child is HTMLElement => child.localName === "swell-lookup-list",
    );
  }

  /** The suggestions on show: the options of the list that aren't hidden. */
  #options(): SwellLookupOption[] {
    return [...(this.#list()?.children ?? [])].filter(
      (child): child is SwellLookupOption =>
        child instanceof SwellLookupOption && !child.hidden,
    );
  }

  /** The host's action, while it isn't hidden. */
  #action(): HTMLElement | null {
    return this.querySelector(':scope > [slot="action"]:not([hidden])');
  }

  /** Whether the list has anything to show: a suggestion, even a disabled one that says nothing was found, or the action. */
  #filled(): boolean {
    return this.#options().length > 0 || this.#action() !== null;
  }

  /** Syncs once after a burst of changes, such as a framework replacing every option. */
  #schedule() {
    if (this.#scheduled) return;
    this.#scheduled = true;
    queueMicrotask(() => {
      this.#scheduled = false;
      this.#sync();
    });
  }

  #sync() {
    const control = this.#control;
    if (!control) return;
    const list = this.#list();
    if (list && list !== this.#linked) {
      linkSelect(list, { choose: () => {}, refresh: () => this.#schedule() });
      this.#linked = list;
    }
    if (list) {
      ownId(list, "swell-lookup-list");
      list.setAttribute("aria-labelledby", (this.#label as HTMLElement).id);
      control.setAttribute("role", "combobox");
      control.setAttribute("aria-autocomplete", "list");
      control.setAttribute("aria-expanded", String(this.#open));
      control.setAttribute("aria-controls", list.id);
    } else
      for (const name of [
        "role",
        "aria-autocomplete",
        "aria-expanded",
        "aria-controls",
      ])
        control.removeAttribute(name);
    for (const option of this.#options())
      syncOption(option, { selected: false, disabled: option.disabled });
    if (this.#active && !this.#enabled().includes(this.#active))
      this.#point(undefined);
    this.#update();
  }

  #enabled(): SwellLookupOption[] {
    return this.#options().filter((option) => !option.disabled);
  }

  /** Points the keyboard at `option`, or at no suggestion. */
  #point(option: SwellLookupOption | undefined) {
    if (this.#active && this.#active !== option) activate(this.#active, false);
    this.#active = option;
    const control = this.#control as HTMLInputElement;
    if (option) {
      activate(option, true);
      control.setAttribute("aria-activedescendant", option.id);
      option.scrollIntoView({ block: "nearest" });
    } else control.removeAttribute("aria-activedescendant");
  }

  /** Points at the next enabled suggestion in the direction of `step`, around the ends; from none, at the first or the last. */
  #move(step: 1 | -1) {
    const enabled = this.#enabled();
    if (enabled.length === 0) return;
    const index = this.#active ? enabled.indexOf(this.#active) : -1;
    const next =
      index < 0
        ? step > 0
          ? 0
          : enabled.length - 1
        : (index + step + enabled.length) % enabled.length;
    this.#point(enabled[next]);
  }

  /** Opens the list while the user is typing into the focused field and it has something to show; closes it otherwise. */
  #update() {
    const control = this.#control;
    this.#show(
      this.#wanted &&
        this.isConnected &&
        !this.disabled &&
        !this.readOnly &&
        control !== undefined &&
        control.matches(":focus") &&
        this.#filled(),
    );
  }

  #show(open: boolean) {
    if (open === this.#open) {
      if (open) this.#place();
      return;
    }
    this.#open = open;
    this.#unfollow?.();
    this.#unfollow = undefined;
    if (open) {
      this.#popup.showPopover();
      this.#enter(this.#place());
      this.#unfollow = follow(this.#place);
    } else {
      if (this.#popup.isConnected && this.#popup.matches(":popover-open"))
        this.#popup.hidePopover();
      this.#point(undefined);
    }
    if (this.#list())
      this.#control?.setAttribute("aria-expanded", String(open));
  }

  /** Places the list under the field, or above it when there is more room there; returns whether it went above. */
  #place = (): boolean => {
    const above = place(this.#frame, this.#popup, this);
    this.#popup.style.transformOrigin = above ? "bottom" : "top";
    return above;
  };

  /**
   * Pops the list in from the field's side, at the `base` duration and the `motion` easing.
   * It runs from script: a keyframes name set on the part from script would be looked up in the shadow root, which has no stylesheet.
   */
  #enter(above: boolean) {
    const style = getComputedStyle(this.#popup);
    const duration = milliseconds(
      style.getPropertyValue("--swell-motion-duration-base"),
    );
    if (!duration) return;
    this.#popup.animate(
      [
        {
          opacity: 0,
          transform: `scale(0.96) translateY(${above ? 6 : -6}px)`,
        },
        { opacity: 1, transform: "none" },
      ],
      { duration, easing: style.getPropertyValue("--swell-motion-easing") },
    );
  }

  #onKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing) return;
    if (this.disabled || this.readOnly || !this.#list()) return;
    const { key } = event;
    if (key === "ArrowDown" || key === "ArrowUp") {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (!this.#filled()) return;
      event.preventDefault();
      // The arrows open the list as typing does; Alt+Down opens it without pointing at a suggestion.
      this.#wanted = true;
      this.#update();
      if (!event.altKey) this.#move(key === "ArrowDown" ? 1 : -1);
    } else if (key === "Enter" && this.#open && this.#active) {
      event.preventDefault();
      this.#active.click();
    } else if (key === "Escape" && this.#open) {
      event.preventDefault();
      this.#close();
    } else if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(key))
      this.#point(undefined);
  };

  #onFocusOut = (event: FocusEvent) => {
    const next = event.relatedTarget;
    if (next instanceof Node && this.contains(next)) return;
    this.#close();
  };

  /** Closes the list until the user types again. */
  #close() {
    this.#wanted = false;
    this.#show(false);
  }

  #onClick = (event: MouseEvent) => {
    const target = event.target as Element;
    const action = target.closest?.('[slot="action"]');
    if (action?.parentElement === this) {
      // The action is done with the list. Its focus goes back to the input, unless the host moved it.
      if (action.contains(document.activeElement)) this.#control?.focus();
      this.#close();
      return;
    }
    const option = target.closest?.("swell-lookup-option");
    if (
      !(option instanceof SwellLookupOption) ||
      option.parentElement !== this.#list() ||
      option.disabled ||
      this.disabled ||
      this.readOnly
    )
      return;
    this.#close();
    // The default comes after the click has reached every handler, so a framework's handler on the page can still prevent it.
    setTimeout(() => {
      if (!event.defaultPrevented && option.isConnected) this.#write(option);
    });
  };

  #write(option: SwellLookupOption) {
    const control = this.#control as HTMLInputElement;
    control.value = option.label;
    this.#writing = true;
    try {
      control.dispatchEvent(
        new InputEvent("input", {
          bubbles: true,
          composed: true,
          inputType: "insertReplacementText",
          data: option.label,
        }),
      );
    } finally {
      this.#writing = false;
    }
    control.dispatchEvent(new Event("change", { bubbles: true }));
  }
}

defineElement("swell-lookup", SwellLookup);

declare global {
  interface HTMLElementTagNameMap {
    "swell-lookup": SwellLookup;
  }
}
