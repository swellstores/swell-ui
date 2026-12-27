import { defineElement, upgradeProperty } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import { focusFirst } from "../../../runtime/focus.ts";
import { follow, place } from "../../../runtime/popup.ts";
import { announceToggle } from "../../../runtime/toggle.ts";
import styles from "./popover.css?inline";

/** The panel takes the focus of a press on its text, so Escape still gives the focus back to the trigger. */
const TEMPLATE = `<slot name="trigger"></slot><div part="panel" role="dialog" popover="auto" tabindex="-1"><slot></slot></div>`;

/**
 * A popover: a small dialog that floats at the host's trigger, such as the language and currency picker of a checkout.
 * The trigger opens and closes it; opened by the trigger, it moves the focus to its first control. Escape closes it and gives the focus back to the trigger;
 * a press outside it and the focus leaving it close it too. A choice inside keeps it open.
 * The panel sits under the trigger, or above it when there is more room there, at the trigger's start edge, or at its end edge when it would leave the window there.
 * Its content sets its width, at least the trigger's and at most the window's less 16px.
 * Name it with `aria-label`, such as `Language and currency`.
 *
 * @tag swell-popover
 * @slot trigger - The host's button that opens and closes the panel: a `<button>` or a `<swell-button>`, with `type="button"` inside a form, or a `<swell-link>` without `href`. The popover sets its `aria-expanded`. A listener that cancels the press, also a framework's handler on the page, keeps the panel closed.
 * @slot - The content of the panel.
 * @attr {boolean} open - The panel is open. Set it to open the panel without moving the focus; remove it to close the panel, which gives the focus back to the trigger when the focus is inside.
 * @fires {ToggleEvent} toggle - The panel opened or closed: by the trigger, Escape, a press outside, the focus leaving it or script, also as it starts open or leaves the page open. A `ToggleEvent` with `oldState` and `newState`, fired once the script that changed `open` has run; it doesn't bubble and can't be cancelled.
 * @csspart panel - The floating panel.
 */
export class SwellPopover extends SwellShadowElement {
  static override styles = styles;
  static override template = TEMPLATE;
  /** What `aria-haspopup` says on the trigger; nothing for a panel of any content. */
  static popup = "";
  static override observedAttributes = [
    ...SwellShadowElement.observedAttributes,
    "open",
    "aria-label",
  ];

  /** Whether the panel was open when the trigger was pressed: its light dismiss closes it before the click. */
  #openOnPress: boolean | undefined;
  /** The panel closes because the focus left it, so the focus stays where it went. */
  #focusLeft = false;
  /** The panel is opening or closing by itself, as on Escape; `open` follows it. */
  #toggling = false;
  #unfollow: (() => void) | undefined;
  #announce = announceToggle(this);

  constructor() {
    super();
    const trigger = this.shadowRoot?.querySelector('slot[name="trigger"]');
    trigger?.addEventListener("pointerdown", () => {
      this.#openOnPress = this.open;
      addEventListener("pointerup", this.#release, { capture: true });
      addEventListener("pointercancel", this.#release, { capture: true });
    });
    trigger?.addEventListener("slotchange", () => this.#syncTrigger());
    trigger?.addEventListener("click", (event) => {
      const wasOpen = this.#openOnPress ?? this.open;
      this.#openOnPress = undefined;
      // The default comes after the click has reached every handler, so a framework's handler on the page can still cancel it.
      setTimeout(() => {
        if (event.defaultPrevented || !this.isConnected) return;
        this.open = !wasOpen;
        if (this.open) this.focusContent();
      });
    });
    this.panel.addEventListener("beforetoggle", (event) => {
      const open = event.newState === "open";
      // `:focus-within` misses a control in the top-layer panel in Chromium and WebKit, so the root's active element tells.
      const active = (this.getRootNode() as Document | ShadowRoot)
        .activeElement;
      if (!open && !this.#focusLeft && active && this.contains(active))
        this.trigger?.focus();
      this.#focusLeft = false;
      this.#syncOpen(open);
      this.#toggling = true;
      this.open = open;
      this.#toggling = false;
    });
    this.addEventListener("focusout", (event) => {
      const next = event.relatedTarget;
      if (!this.open) return;
      if (next instanceof Node) {
        if (!this.contains(next)) this.#leave();
        return;
      }
      // A frame takes the focus with no related target; the window losing the focus also has none and keeps the panel.
      setTimeout(() => {
        const active = document.activeElement;
        if (active instanceof HTMLIFrameElement && !this.contains(active))
          this.#leave();
      });
    });
  }

  /** Closes the panel after the focus left it; the focus stays where it went. */
  #leave() {
    if (!this.open) return;
    this.#focusLeft = true;
    this.open = false;
  }

  get open(): boolean {
    return this.hasAttribute("open");
  }

  set open(value: boolean) {
    this.toggleAttribute("open", Boolean(value));
  }

  override connectedCallback(): void {
    upgradeProperty(this, "open");
    super.connectedCallback();
    this.#syncTrigger();
    this.#syncPanel();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    // A popover that leaves the page closes without `beforetoggle` in Firefox and WebKit.
    this.#syncOpen(false);
    this.open = false;
  }

  protected override update(name: string): void {
    if (name === "aria-label") this.#syncLabel();
    // The panel shows first: a popover it pushes out announces its close before this one's open.
    if (name === "open") {
      this.#syncPanel();
      this.#announce();
    }
  }

  protected get panel(): HTMLElement {
    return this.shadowRoot?.querySelector('[part="panel"]') as HTMLElement;
  }

  protected get trigger(): HTMLElement | null {
    return this.querySelector<HTMLElement>(':scope > [slot="trigger"]');
  }

  /** The name of the panel. */
  protected get label(): string | null {
    return this.getAttribute("aria-label");
  }

  /** Moves the focus into the panel that the trigger opened. */
  protected focusContent(): void {
    focusFirst(this, this.panel);
  }

  #syncLabel() {
    const { label } = this;
    if (label) this.panel.setAttribute("aria-label", label);
    else this.panel.removeAttribute("aria-label");
  }

  /** Shows or hides the panel to match `open`; the panel's `beforetoggle` does the rest. */
  #syncPanel() {
    if (!this.isConnected || this.#toggling) return;
    const shown = this.panel.matches(":popover-open");
    if (this.open && !shown) this.panel.showPopover();
    else if (!this.open && shown) this.panel.hidePopover();
    if (!this.open) return;
    this.#place();
    // In a slot that isn't drawn yet, such as a cell of a table, the trigger has a place in the next frame.
    if (!this.getClientRects().length)
      requestAnimationFrame(() => this.open && this.#place());
  }

  #syncOpen(open: boolean) {
    this.#unfollow?.();
    this.#unfollow = open ? follow(this, this.#place) : undefined;
    this.#syncTrigger(open);
    this.#syncLabel();
  }

  /** The element that carries `aria-expanded`; a trigger that leaves the slot loses it. */
  #expanded: HTMLElement | undefined;

  #syncTrigger(open = this.open) {
    const trigger = this.trigger ?? undefined;
    const { popup } = this.definition as typeof SwellPopover;
    if (this.#expanded !== trigger) {
      this.#expanded?.removeAttribute("aria-expanded");
      if (popup) this.#expanded?.removeAttribute("aria-haspopup");
    }
    trigger?.setAttribute("aria-expanded", String(open));
    if (popup) trigger?.setAttribute("aria-haspopup", popup);
    this.#expanded = trigger;
  }

  /** Forgets the press on the trigger once its click, if any, has run. */
  #release = () => {
    removeEventListener("pointerup", this.#release, { capture: true });
    removeEventListener("pointercancel", this.#release, { capture: true });
    setTimeout(() => (this.#openOnPress = undefined));
  };

  /** Places the panel under the trigger, or above it when there is more room there; the class picks the entrance's side. */
  #place = () => {
    const panel = this.panel;
    const anchor = this.trigger ?? this;
    const above = place(anchor, panel, this);
    panel.classList.toggle("above", above);
    // The panel grows from the middle of its trigger, wherever it lines up; its box is still scaled by the entrance, so `left` tells where it sits.
    const trigger = anchor.getBoundingClientRect();
    const x = (trigger.left + trigger.right) / 2 - parseFloat(panel.style.left);
    panel.style.transformOrigin = `${x}px ${above ? "100%" : "0"}`;
  };
}

defineElement("swell-popover", SwellPopover);

declare global {
  interface HTMLElementTagNameMap {
    "swell-popover": SwellPopover;
  }
}
