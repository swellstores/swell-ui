import { defineElement, upgradeProperty } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import styles from "./disclosure.css?inline";

/** What the disclosure focuses when its trigger opens it: the first control of its content. */
const CONTROL =
  'input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled), a[href], [tabindex]:not([tabindex="-1"]), swell-select';

/**
 * A disclosure: content that stays hidden until the shopper presses its trigger, such as "Add apartment, suite, etc." and the field it reveals.
 * The trigger opens it and leaves; the focus moves to the first control of the content.
 * The host can also set `open` itself, for example from a checkbox, and remove it to close the content and bring the trigger back.
 *
 * @tag swell-disclosure
 * @slot trigger - The host's button that opens the content, such as `<swell-link appearance="plain">`; a native `<button>` needs `type="button"` inside a form.
 * @slot - The content.
 * @attr {boolean} open - Shows the content and hides the trigger. Set on connect, the content shows at once.
 * @csspart content - The box that expands to show the content.
 */
export class SwellDisclosure extends SwellShadowElement {
  static override styles = styles;
  static override template = `<slot name="trigger"></slot><div part="content" tabindex="-1"><div class="clip"><slot></slot></div></div>`;
  static override observedAttributes = [
    ...SwellShadowElement.observedAttributes,
    "open",
  ];

  constructor() {
    super();
    this.shadowRoot
      ?.querySelector('slot[name="trigger"]')
      ?.addEventListener("click", () => {
        if (this.open) return;
        this.open = true;
        (this.#control() ?? this.#content).focus();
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

  /** Closing with the focus inside would leave it on hidden content, so it goes back to the trigger. */
  protected override update(name: string): void {
    if (name !== "open" || this.open || !this.matches(":focus-within")) return;
    this.querySelector<HTMLElement>(':scope > [slot="trigger"]')?.focus();
  }

  get #content(): HTMLElement {
    return this.shadowRoot?.querySelector('[part="content"]') as HTMLElement;
  }

  #control(): HTMLElement | undefined {
    for (const child of this.children) {
      if (child.slot === "trigger") continue;
      const control = child.matches(CONTROL)
        ? child
        : child.querySelector(CONTROL);
      if (control instanceof HTMLElement) return control;
    }
    return undefined;
  }
}

defineElement("swell-disclosure", SwellDisclosure);

declare global {
  interface HTMLElementTagNameMap {
    "swell-disclosure": SwellDisclosure;
  }
}
