import { defineElement, upgradeProperty } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import { focusAmong, focused } from "../../../runtime/focus.ts";
import { CLOSE_ICON } from "../../../runtime/icons.ts";
import { topModal, trackModal } from "../../../runtime/modals.ts";
import { announceToggle } from "../../../runtime/toggle.ts";
import "../button/button.ts";
import "../text/text.ts";
import styles from "./dialog.css?inline";

/** The body takes the focus when no field does, so the arrow keys scroll it. */
const TEMPLATE = `
  <dialog part="dialog">
    <div class="head">
      <div class="title"><swell-text id="heading" type="subheading" level="2"></swell-text></div>
      <swell-button class="close" type="button" variant="secondary" appearance="plain" size="small" aria-label="Close">${CLOSE_ICON}</swell-button>
    </div>
    <div class="body" id="body" tabindex="-1"><div><slot></slot></div></div>
    <div class="foot" hidden><slot name="actions"></slot></div>
  </dialog>`;

/** What a dialog focuses as it opens: its first field. */
const FIELD =
  'input:not([type="hidden"]), select, textarea, [contenteditable], swell-select, swell-radio, swell-quantity';

/** A popup open in the dialog, which a press outside it or Escape closes before the dialog. */
const POPUP =
  ':popover-open, :state(open), :is(swell-popover, swell-menu)[open], [role="combobox"][aria-expanded="true"]';

/** Whether a popup is open in `root` or in the shadow root of an element there, such as the select of a table. */
const popupIn = (root: ParentNode): boolean =>
  [...root.querySelectorAll("*")].some(
    (element) =>
      element.matches(POPUP) ||
      (element.shadowRoot !== null && popupIn(element.shadowRoot)),
  );

/** What had the focus before each dialog, then before the one under it. */
const openers = new WeakMap<HTMLDialogElement, (Element | null)[]>();

/**
 * A dialog above the page, for a short form, a decision or a record's details: while it is open, the rest of the page neither scrolls nor takes presses or the focus.
 * It opens and closes with `open`, or with `show()` and `close()`. Its close button, Escape and a press outside it close it; listen to `toggle` to follow.
 * It focuses its first field as it opens, or the element with `autofocus`, and gives the focus back as it closes, also when it leaves the page.
 * Long content scrolls between the heading and the actions. On a phone the dialog is a sheet at the bottom of the window.
 * The host lays the content out, such as the space between fields. In a form, put the form around the dialog, or name the form's id in the `form` attribute of the button in `actions`.
 *
 * @tag swell-dialog
 * @slot - The content.
 * @slot actions - The buttons at the end of the dialog's foot: the one that dismisses first, such as Cancel, the main one last.
 * @attr {boolean} open - The dialog is open.
 * @attr {string} heading - The heading, which names the dialog.
 * @attr {string} aria-label - The name of a dialog without a heading.
 * @attr {"side"} placement - Where the dialog opens: `side`, a panel as high as the window at its end edge, such as for a record's details beside its list; without it, in the middle.
 * @attr {"small" | "medium" | "large"} size - How wide the dialog is, 400, 560 or 820px, and at the side 400, 520 or 720px: `small` for a question, `medium`, the default, for a form, `large` for a table or a preview.
 * @attr {boolean} persistent - Only the close button and the host close the dialog, not Escape or a press outside it, such as while it holds unsaved work.
 * @attr {string} close-label - The name of the close button; `Close` by default.
 * @fires {ToggleEvent} toggle - The dialog opened or closed, by the user or by script, also as it starts open or leaves the page open. A `ToggleEvent` with `oldState` and `newState`, fired once the script that changed `open` has run; it doesn't bubble and can't be cancelled.
 * @csspart dialog - The box of the dialog.
 */
export class SwellDialog extends SwellShadowElement {
  static override styles = styles;
  static override template = TEMPLATE;
  static override observedAttributes = [
    ...SwellShadowElement.observedAttributes,
    "open",
    "heading",
    "aria-label",
    "close-label",
  ];

  #dialog: HTMLDialogElement;
  #body: HTMLElement;
  /** The press started outside the dialog, with no popup open to close first. */
  #pressedOutside = false;
  #announce = announceToggle(this);

  constructor() {
    super();
    const root = this.shadowRoot as ShadowRoot;
    this.#dialog = root.querySelector("dialog") as HTMLDialogElement;
    this.#body = root.querySelector(".body") as HTMLElement;
    root
      .querySelector(".close")
      ?.addEventListener("click", () => (this.open = false));
    const foot = root.querySelector(".foot") as HTMLElement;
    const actions = foot.firstElementChild as HTMLSlotElement;
    actions.addEventListener("slotchange", () => {
      foot.hidden = actions.assignedElements().length === 0;
    });
    // The backdrop is the dialog's own; its content covers the rest of it.
    this.#dialog.addEventListener("pointerdown", (event) => {
      this.#pressedOutside = event.target === this.#dialog && !popupIn(this);
    });
    this.#dialog.addEventListener("click", (event) => {
      if (
        event.target === this.#dialog &&
        this.#pressedOutside &&
        !this.hasAttribute("persistent")
      )
        this.open = false;
    });
    // The `cancel` of a file input inside bubbles through here.
    this.#dialog.addEventListener("cancel", (event) => {
      if (event.target !== this.#dialog) return;
      event.preventDefault();
      if (!this.hasAttribute("persistent")) this.open = false;
    });
    // Chromium closes the dialog by itself on a second Escape or back gesture, whatever `cancel` says.
    this.#dialog.addEventListener("close", () => {
      if (this.#dialog.open) return;
      trackModal(this.#dialog, false);
      this.open = false;
    });
    this.#body.addEventListener("scroll", () => this.#syncScroll());
    if (typeof ResizeObserver !== "undefined") {
      const sizes = new ResizeObserver(() => {
        this.#syncScroll();
        // Where the page stops drawing it, such as in a table's row that a search leaves out, an open dialog would block the page unseen.
        if (!this.#dialog.getClientRects().length) this.open = false;
      });
      sizes.observe(this.#body);
      sizes.observe(this.#body.firstElementChild as HTMLElement);
    }
  }

  get open(): boolean {
    return this.hasAttribute("open");
  }

  set open(value: boolean) {
    this.toggleAttribute("open", Boolean(value));
  }

  /** Opens the dialog. */
  show(): void {
    this.open = true;
  }

  /** Closes the dialog. */
  close(): void {
    this.open = false;
  }

  override connectedCallback(): void {
    upgradeProperty(this, "open");
    super.connectedCallback();
    this.#syncOpen();
    // On the document, as the focus leaves the dialog with a button that goes.
    document.addEventListener("keydown", this.#onKeyDown);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.open = false;
    document.removeEventListener("keydown", this.#onKeyDown);
  }

  protected override update(name: string): void {
    if (name === "open") {
      this.#syncOpen();
      this.#announce();
    } else this.#syncNames();
  }

  #onKeyDown = (event: KeyboardEvent) => {
    if (
      event.key === "Escape" &&
      this.hasAttribute("persistent") &&
      topModal() === this.#dialog &&
      !popupIn(this)
    )
      event.preventDefault();
  };

  /** Opens or closes the native dialog to match `open`. */
  #syncOpen() {
    const dialog = this.#dialog;
    const open = this.open && this.isConnected;
    if (open === dialog.open) return;
    if (!open) {
      dialog.close();
      trackModal(dialog, false);
      this.#focusBack();
      return;
    }
    const under = topModal();
    openers.set(dialog, [focused(), ...((under && openers.get(under)) ?? [])]);
    dialog.removeAttribute("aria-describedby");
    dialog.showModal();
    // WebKit lays a dialog that joins the page out for the window's size before its last change, until the shadow root takes its styles anew.
    const root = this.shadowRoot as ShadowRoot;
    root.adoptedStyleSheets = [...root.adoptedStyleSheets];
    this.#body.scrollTop = 0;
    this.#body.focus();
    trackModal(dialog, true);
    // A framework may set `open` before it renders the content of the same update.
    queueMicrotask(() => this.#focusField());
    this.#focusLate();
  }

  /** Focuses the host's choice, or the first field if it is in view: one further down would scroll the start of the content away. */
  #focusField() {
    if (!this.#dialog.open || focused() !== this.#body) return;
    if (focusAmong(this, "[autofocus]")) return;
    if (!focusAmong(this, FIELD, { preventScroll: true })) {
      // A question has no field to announce, so screen readers read its content with its heading.
      if (this.getAttribute("placement") !== "side")
        this.#dialog.setAttribute("aria-describedby", "body");
      return;
    }
    const field = focused()?.getBoundingClientRect();
    if (field && field.top > this.#body.getBoundingClientRect().bottom)
      this.#body.focus();
  }

  /** Focuses the first field once the kit's elements that are still loading are defined, while the focus waits on the body. */
  #focusLate() {
    const late = [...this.querySelectorAll(":not(:defined)")]
      .map((element) => element.localName)
      .filter((name) => name.startsWith("swell-"));
    if (late.length === 0) return;
    void Promise.all(late.map((name) => customElements.whenDefined(name))).then(
      () => this.#focusField(),
    );
  }

  /** Gives the focus back where the browser doesn't: from a dialog that left the page, or that closed together with the one it was opened from. */
  #focusBack() {
    const lost = () =>
      this.matches(":focus-within") ||
      (focused() ?? document.body) === document.body;
    for (const opener of openers.get(this.#dialog) ?? [])
      if (lost())
        (opener as HTMLElement | null)?.focus({ preventScroll: true });
  }

  #syncNames() {
    const heading = this.getAttribute("heading") ?? "";
    const text = this.shadowRoot?.querySelector("swell-text") as HTMLElement;
    text.textContent = heading;
    text.hidden = !heading;
    const label = this.getAttribute("aria-label");
    if (heading) this.#dialog.setAttribute("aria-labelledby", "heading");
    else this.#dialog.removeAttribute("aria-labelledby");
    if (label && !heading) this.#dialog.setAttribute("aria-label", label);
    else this.#dialog.removeAttribute("aria-label");
    this.shadowRoot
      ?.querySelector(".close")
      ?.setAttribute("aria-label", this.getAttribute("close-label") ?? "Close");
  }

  /** A body that scrolls is a Tab stop, for the arrow keys, and draws a line under the heading while its start is out of view. */
  #syncScroll() {
    const body = this.#body;
    body.tabIndex = body.scrollHeight > body.clientHeight ? 0 : -1;
    this.#dialog.classList.toggle("scrolled", body.scrollTop > 0);
  }
}

defineElement("swell-dialog", SwellDialog);

declare global {
  interface HTMLElementTagNameMap {
    "swell-dialog": SwellDialog;
  }
}
