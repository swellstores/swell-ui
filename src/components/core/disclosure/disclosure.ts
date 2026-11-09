import { defineElement, upgradeProperty } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import { focusFirst } from "../../../runtime/focus.ts";
import styles from "./disclosure.css?inline";

/**
 * A disclosure: content that stays hidden until the shopper presses its trigger, such as "Add apartment, suite, etc." and the field it reveals.
 * The trigger opens it and leaves; the focus moves to the first control of the content.
 * The host can also set `open` itself, for example from a checkbox, and remove it to close the content and bring the trigger back; without a trigger, the host moves the focus out first.
 * Closed content stays in the page and in the form: render it only while open, or disable its fields, so a required field doesn't block the submit.
 *
 * @tag swell-disclosure
 * @slot trigger - The host's button that opens the content, such as `<swell-link appearance="plain">`; a button, not a link with `href`. Inside a form a `<button>` or a `<swell-button>` needs `type="button"`. A listener that cancels the press, also a framework's handler on the page, keeps the content closed.
 * @slot - The content.
 * @attr {boolean} open - Shows the content and hides the trigger. Set on connect, the content shows at once.
 * @csspart content - The box that expands to show the content.
 * @cssstate closing - The content collapses; the trigger is back, out of the flow and invisible until it ends.
 */
export class SwellDisclosure extends SwellShadowElement {
  static override styles = styles;
  static override template = `<slot name="trigger"></slot><div part="content" inert><div class="clip"><slot></slot></div></div>`;
  static override observedAttributes = [
    ...SwellShadowElement.observedAttributes,
    "open",
  ];

  constructor() {
    super();
    this.shadowRoot
      ?.querySelector('slot[name="trigger"]')
      ?.addEventListener("click", (event) => {
        if (this.open) return;
        // The default comes after the click has reached every handler, so a framework's handler on the page can still cancel it.
        setTimeout(() => {
          if (event.defaultPrevented || this.open || !this.isConnected) return;
          this.open = true;
          focusFirst(this, this.#content);
        });
      });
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
  }

  /**
   * Closed content is inert, so Tab skips it while it collapses; closing with the focus inside gives the focus back to the trigger first.
   * While the content collapses, the element is in the `closing` state.
   */
  protected override update(name: string): void {
    if (name !== "open") return;
    const closing = !this.open && !this.#content.inert;
    if (closing) this.internals.states.add("closing");
    if (!this.open && this.matches(":focus-within"))
      this.querySelector<HTMLElement>(':scope > [slot="trigger"]')?.focus();
    this.#content.inert = !this.open;
    if (!closing) {
      this.internals.states.delete("closing");
      return;
    }
    // getAnimations() starts the content's transitions; with none, such as under reduced motion, the trigger comes back at once.
    const collapsed = this.#content
      .getAnimations()
      .map((animation) => animation.finished.catch(() => undefined));
    void Promise.all(collapsed).then(() => {
      if (!this.open) this.internals.states.delete("closing");
    });
  }

  get #content(): HTMLElement {
    return this.shadowRoot?.querySelector('[part="content"]') as HTMLElement;
  }
}

defineElement("swell-disclosure", SwellDisclosure);

declare global {
  interface HTMLElementTagNameMap {
    "swell-disclosure": SwellDisclosure;
  }
}
