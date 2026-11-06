import { defineElement } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import { ATTRIBUTES } from "../../../runtime/tokens.generated.ts";
import styles from "./status.css?inline";

const svg = (body: string) =>
  `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

const ICONS: Record<string, string> = {
  danger: svg(
    '<circle cx="10" cy="10" r="7.5"/><path d="M10 6.5v4"/><path d="M10 13.5h.01"/>',
  ),
  success: svg(
    '<circle cx="10" cy="10" r="7.5"/><path d="m6.75 10.25 2.25 2.25 4.25-4.5"/>',
  ),
  warning: svg(
    '<path d="M10 3.25 17.5 16.5h-15z"/><path d="M10 8.5v3.5"/><path d="M10 14.25h.01"/>',
  ),
};

/**
 * A status message: an error, a success or a warning.
 *
 * @tag swell-status
 * @slot - The message.
 * @attr {"danger" | "success" | "warning"} type - What the message means: its color, icon and role.
 * @attr {"filled" | "outline" | "plain"} appearance - How the message is drawn; the configured setting by default.
 * @csspart message - The message box.
 * @cssstate filled - The message has its background, border and icon.
 * @cssstate outline - The message has its border and icon.
 * @cssstate plain - The message has its icon only.
 */
export class SwellStatus extends SwellShadowElement {
  static override group = "status";
  static override appearance = "status";
  static override styles = styles;
  static override template = `<div part="message" role="status"><span class="icon" aria-hidden="true" hidden></span><slot></slot></div>`;

  override connectedCallback(): void {
    this.#render();
    super.connectedCallback();
  }

  protected override update(name: string): void {
    if (name === "type") this.#render();
  }

  #render() {
    const type = this.getAttribute("type");
    const known =
      type !== null && (ATTRIBUTES.status?.type ?? []).includes(type);
    const message = this.shadowRoot?.querySelector('[part="message"]');
    const icon = this.shadowRoot?.querySelector<HTMLElement>(".icon");
    message?.setAttribute("role", type === "danger" ? "alert" : "status");
    if (icon) {
      icon.hidden = !known;
      icon.innerHTML = known ? (ICONS[type] ?? "") : "";
    }
  }
}

defineElement("swell-status", SwellStatus);

declare global {
  interface HTMLElementTagNameMap {
    "swell-status": SwellStatus;
  }
}
