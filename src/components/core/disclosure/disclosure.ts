import { defineElement, upgradeProperty } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import styles from "./disclosure.css?inline";

/** What the disclosure tries to focus when its trigger opens it, in the order of its content. */
const CONTROL =
  'input:not([type="hidden"]), select, textarea, button, a[href], [tabindex]:not([tabindex="-1"]), swell-select, swell-link, swell-chip';

/**
 * A disclosure: content that stays hidden until the shopper presses its trigger, such as "Add apartment, suite, etc." and the field it reveals.
 * The trigger opens it and leaves; the focus moves to the first control of the content.
 * The host can also set `open` itself, for example from a checkbox, and remove it to close the content and bring the trigger back; without a trigger, the host moves the focus out first.
 * Closed content stays in the page and in the form: render it only while open, or disable its fields, so a required field doesn't block the submit.
 *
 * @tag swell-disclosure
 * @slot trigger - The host's button that opens the content, such as `<swell-link appearance="plain">`; a button, not a link with `href`. Inside a form a `<button>` or a `<swell-button>` needs `type="button"`. A listener that cancels the press keeps the content closed.
 * @slot - The content.
 * @attr {boolean} open - Shows the content and hides the trigger. Set on connect, the content shows at once.
 * @csspart content - The box that expands to show the content.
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
        if (this.open || event.defaultPrevented) return;
        this.open = true;
        this.#focusContent();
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

  /** Closed content is inert, so Tab skips it while it collapses; closing with the focus inside gives the focus back to the trigger first. */
  protected override update(name: string): void {
    if (name !== "open") return;
    if (!this.open && this.matches(":focus-within"))
      this.querySelector<HTMLElement>(':scope > [slot="trigger"]')?.focus();
    this.#content.inert = !this.open;
  }

  get #content(): HTMLElement {
    return this.shadowRoot?.querySelector('[part="content"]') as HTMLElement;
  }

  /** Focuses the first control that takes the focus (a hidden or disabled one doesn't), else the content itself for as long as it holds the focus. */
  #focusContent() {
    const controls = this.querySelectorAll<HTMLElement>(
      `:scope > :not([slot="trigger"]):is(${CONTROL}), :scope > :not([slot="trigger"]) :is(${CONTROL})`,
    );
    for (const control of controls) {
      control.focus();
      if (control.matches(":focus-within")) return;
    }
    const content = this.#content;
    content.tabIndex = -1;
    content.addEventListener(
      "blur",
      () => content.removeAttribute("tabindex"),
      {
        once: true,
      },
    );
    content.focus();
  }
}

defineElement("swell-disclosure", SwellDisclosure);

declare global {
  interface HTMLElementTagNameMap {
    "swell-disclosure": SwellDisclosure;
  }
}
