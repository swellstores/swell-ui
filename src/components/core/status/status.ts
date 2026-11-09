import { defineElement } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import { ATTRIBUTES } from "../../../runtime/tokens.generated.ts";
import styles from "./status.css?inline";

const svg = (body: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

const ICONS: Record<string, string> = {
  danger: svg(
    '<circle cx="12" cy="12" r="9"/><path d="M12 8v4.5"/><path d="M12 16h.01"/>',
  ),
  success: svg(
    '<circle cx="12" cy="12" r="9"/><path d="m8.1 12.3 2.7 2.7 5.1-5.4"/>',
  ),
  warning: svg(
    '<path d="M12 3.9 21 19.8H3z"/><path d="M12 10.2v4.2"/><path d="M12 17.1h.01"/>',
  ),
};

/** How long a fresh region stays empty, so screen readers register it before its message; as in React Aria. */
const REGISTER_MS = 100;
/** How long an announcement stays in the accessibility tree after it is made; as in React Aria. */
const CLEAR_MS = 7000;

/**
 * A status message: an error, a success or a warning.
 * Screen readers announce it when it is added after the page has loaded and when its text or type changes:
 * each message goes into a fresh visually hidden region, an alert for danger and a status otherwise.
 *
 * @tag swell-status
 * @slot - The message.
 * @slot start - An icon before the message, drawn 4px larger than the text, or 2px larger than the smaller text of a plain message; it replaces the type's icon and is hidden from screen readers.
 * @slot end - An action after the message, such as a `<swell-button size="xsmall">`; it is left out of the announcement.
 * @attr {"danger" | "success" | "warning"} type - What the message means: its color, icon and how it is announced.
 * @attr {"xsmall" | "small" | "medium" | "large" | "xlarge"} size - How large the message is: its text, padding and icon follow the text of the size; `medium` by default.
 * @attr {"filled" | "outline" | "plain" | "quiet"} appearance - How the message is drawn; the configured setting by default. `quiet`, for a note, comes from the attribute only.
 * @csspart message - The message box.
 * @cssstate filled - The message has its background, border and icon.
 * @cssstate outline - The message has its border and icon.
 * @cssstate plain - The message has its icon only and the font of a field error.
 * @cssstate quiet - The message is a note in the quiet palette, without a border or the type's icon.
 * @cssstate end-content - The message has content in its `end` slot: its items are centered.
 * @cssstate typed - The message has a known type and isn't quiet: it takes the colors of its type.
 */
export class SwellStatus extends SwellShadowElement {
  static override group = "status";
  static override appearance = "status";
  static override appearances = ["quiet"];
  static override styles = styles;
  static override template = `<div part="message"><span class="icon" aria-hidden="true" hidden><span class="type"></span><slot name="start"></slot></span><slot></slot><slot name="end"></slot></div>`;

  #observer = new MutationObserver((records) => {
    this.#render();
    if (records.some((record) => this.#changesMessage(record)))
      this.#announce();
  });
  #region: HTMLElement | undefined;
  #timers: ReturnType<typeof setTimeout>[] = [];
  #connectedBefore = false;
  /** The markup of the type's icon now shown, so a change elsewhere leaves it in place. */
  #typeIcon = "";

  constructor() {
    super();
    for (const slot of this.shadowRoot?.querySelectorAll("slot[name]") ?? [])
      slot.addEventListener("slotchange", () => this.#render());
  }

  override connectedCallback(): void {
    this.#render();
    this.#observer.observe(this, {
      childList: true,
      subtree: true,
      characterData: true,
      attributeFilter: ["hidden"],
    });
    if (!this.#connectedBefore && document.readyState === "complete")
      this.#announce();
    this.#connectedBefore = true;
    super.connectedCallback();
  }

  override disconnectedCallback(): void {
    this.#observer.disconnect();
    this.#clear();
    super.disconnectedCallback();
  }

  protected override update(name: string): void {
    if (name !== "type" && name !== "appearance") return;
    this.#render();
    // A new type is news to a screen reader; a new look isn't.
    if (name === "type" && this.isConnected) this.#announce();
  }

  /** Replaces the region with a fresh one and puts the message into it a moment later. */
  #announce() {
    this.#clear();
    const message = [...this.childNodes]
      .filter((node) =>
        node instanceof Element ? !node.slot : node instanceof Text,
      )
      .map((node) => node.textContent)
      .join("")
      .replace(/\s+/g, " ")
      .trim();
    if (!message || !this.shadowRoot) return;
    const region = document.createElement("div");
    region.className = "announcement";
    region.setAttribute(
      "role",
      this.getAttribute("type") === "danger" ? "alert" : "status",
    );
    this.shadowRoot.append(region);
    this.#region = region;
    this.#timers = [
      setTimeout(() => {
        region.textContent = message;
      }, REGISTER_MS),
      setTimeout(() => this.#clear(), REGISTER_MS + CLEAR_MS),
    ];
  }

  #clear() {
    for (const timer of this.#timers) clearTimeout(timer);
    this.#timers = [];
    this.#region?.remove();
    this.#region = undefined;
  }

  /** Whether a change reaches the message: anything but the slotted content, such as a start icon, and the `hidden` attribute. */
  #changesMessage(record: MutationRecord): boolean {
    if (record.type === "attributes") return false;
    let node = record.target;
    while (node.parentNode && node.parentNode !== this) node = node.parentNode;
    const nodes =
      record.target === this
        ? [...record.addedNodes, ...record.removedNodes]
        : [node];
    return nodes.some((child) => !(child instanceof Element && child.slot));
  }

  #render() {
    const type = this.getAttribute("type");
    // A quiet note keeps its type's role but none of its look.
    const known =
      type !== null &&
      (ATTRIBUTES.status?.type ?? []).includes(type) &&
      this.getAttribute("appearance") !== "quiet";
    const icon = this.shadowRoot?.querySelector<HTMLElement>(".icon");
    const start =
      this.shadowRoot?.querySelector<HTMLSlotElement>('slot[name="start"]');
    const typeIcon = icon?.querySelector<HTMLElement>(".type");
    if (icon && start && typeIcon) {
      const own = start
        .assignedElements()
        .some((element) => !element.hasAttribute("hidden"));
      icon.hidden = !known && !own;
      typeIcon.hidden = !known || own;
      const svg = known ? (ICONS[type] ?? "") : "";
      if (svg !== this.#typeIcon) typeIcon.innerHTML = this.#typeIcon = svg;
    }
    if (known) this.internals.states.add("typed");
    else this.internals.states.delete("typed");
    const end = this.shadowRoot
      ?.querySelector<HTMLSlotElement>('slot[name="end"]')
      ?.assignedElements()
      .some((element) => !element.hasAttribute("hidden"));
    if (end) this.internals.states.add("end-content");
    else this.internals.states.delete("end-content");
  }
}

defineElement("swell-status", SwellStatus);

declare global {
  interface HTMLElementTagNameMap {
    "swell-status": SwellStatus;
  }
}
