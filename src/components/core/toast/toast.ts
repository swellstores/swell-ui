import { announce } from "../../../runtime/announce.ts";
import { milliseconds } from "../../../runtime/css.ts";
import { defineElement } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import { CLOSE_ICON, TYPE_ICONS } from "../../../runtime/icons.ts";
import { onModals, topModal } from "../../../runtime/modals.ts";
import "../button/button.ts";
import styles from "./toast.css?inline";

interface Action {
  label: string;
  onClick: () => void;
}

interface Message {
  text: string;
  type: string;
  duration: number;
  element: HTMLElement;
  timer?: ReturnType<typeof setTimeout>;
}

/** How many messages show at once. */
const MOST = 3;

/**
 * Short messages about what just happened, such as "Booking added". Put one `<swell-toast>` on the page and call its `show()`.
 * A message shows at the bottom of the window, above an open dialog too, where a phone shows it at the top, and screen readers read it out. It goes after 5 seconds, not while the pointer or the focus is on the messages; a `danger` stays until it is closed.
 * At most three show at once: one more closes the oldest, a `danger` last. Showing a message again starts it over.
 * What the user must answer or fix belongs in the page or a dialog, such as an error in its field.
 *
 * @tag swell-toast
 * @csspart message - Each message.
 * @csspart plain - A message without a type, beside `message`.
 * @attr {string} close-label - The name of the close button of each message; `Close` by default.
 */
export class SwellToast extends SwellShadowElement {
  static override styles = styles;
  static override template = "";

  /**
   * The box of the messages, in the top layer. While a modal dialog is open, everything outside it is inert, so the box moves into the top one, and back as it closes;
   * a shadow root of its own keeps its look there.
   */
  #box = document.createElement("div");
  #messages: Message[] = [];
  /** The pointer is on the messages; `:hover` would stay after a touch. */
  #over = false;
  /** What had the focus before the messages. */
  #before: EventTarget | null = null;
  #stop: (() => void) | undefined;

  constructor() {
    super();
    const box = this.#box;
    const root = this.shadowRoot as ShadowRoot;
    box.className = "swell-toast-box";
    box.setAttribute("popover", "manual");
    box.setAttribute("exportparts", "message, plain");
    box
      .attachShadow({ mode: "open" })
      .adoptedStyleSheets.push(...root.adoptedStyleSheets);
    root.append(box);
    box.addEventListener("pointerenter", () => this.#hold(true));
    box.addEventListener("pointerleave", () => this.#hold(false));
    box.addEventListener("focusin", (event) => {
      this.#before = event.relatedTarget;
      this.#wait();
    });
    // The focus has gone once the event is over.
    box.addEventListener("focusout", () => queueMicrotask(() => this.#wait()));
  }

  /**
   * Shows a message and returns the function that closes it. The options: a `type`, `success`, `warning` or `danger`, for its icon and how it is announced;
   * a `duration` in ms, by default 5000, 10000 with an action and 0, until it is closed, for a `danger`; and an `action`, a button such as Undo, with its `label` and `onClick`.
   */
  show(
    message: string,
    // Spelled out, since the types of the other frameworks take it from the manifest as written.
    options?: {
      type?: "success" | "warning" | "danger" | undefined;
      duration?: number | undefined;
      action?: { label: string; onClick: () => void } | undefined;
    },
  ): () => void {
    const { type, duration, action } = options ?? {};
    const text = String(message ?? "").trim();
    if (!text || !this.isConnected) return () => {};
    const entry: Message = {
      text,
      type: type ?? "",
      duration: duration ?? (type === "danger" ? 0 : action ? 10_000 : 5000),
      element: document.createElement("div"),
    };
    const close = () => this.#close(entry);
    this.#draw(entry, action, close);
    const messages = this.#messages;
    this.#close(
      messages.find((each) => each.text === text && each.type === entry.type) ??
        (messages.length < MOST
          ? undefined
          : (messages.find((each) => each.type !== "danger") ?? messages[0])),
    );
    messages.push(entry);
    const root = this.#box.shadowRoot as ShadowRoot;
    root.append(entry.element);
    this.#place();
    this.#play(entry.element, {
      opacity: [0, 1],
      transform: ["translateY(var(--_swell-toast-rise))", "none"],
    });
    this.#wait([entry]);
    announce(root, text, type === "danger" ? "alert" : "status");
    return close;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.#stop = onModals(this.#place);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#stop?.();
    for (const { timer } of this.#messages.splice(0)) clearTimeout(timer);
    this.#box.shadowRoot?.replaceChildren();
    this.shadowRoot?.append(this.#box);
  }

  #draw(
    { text, type, element }: Message,
    action: Action | undefined,
    close: () => void,
  ) {
    const button = (name: string, attributes: string, content = "") =>
      `<swell-button class="${name}" type="button" size="xsmall" variant="secondary" ${attributes}>${content}</swell-button>`;
    element.className = `toast ${type}`;
    element.setAttribute("part", type ? "message" : "message plain");
    element.innerHTML = `${TYPE_ICONS[type] ?? ""}<span class="text"></span>${action ? button("action", "") : ""}${button("close", 'appearance="plain"', CLOSE_ICON)}`;
    const [act, cross] = ["action", "close"].map((name) =>
      element.querySelector(`.${name}`),
    );
    (element.querySelector(".text") as HTMLElement).textContent = text;
    cross?.setAttribute(
      "aria-label",
      this.getAttribute("close-label") ?? "Close",
    );
    cross?.addEventListener("click", close);
    if (!act || !action) return;
    act.textContent = action.label;
    act.addEventListener("click", () => {
      close();
      action.onClick();
    });
  }

  #close(entry: Message | undefined) {
    const messages = this.#messages;
    const index = entry ? messages.indexOf(entry) : -1;
    if (!entry || index < 0) return;
    messages.splice(index, 1);
    clearTimeout(entry.timer);
    if (messages.length === 0) this.#over = false;
    const { element } = entry;
    if (element.contains(this.#box.shadowRoot?.activeElement ?? null)) {
      const next = messages[index] ?? messages.at(-1);
      const target = next?.element.querySelector(".close") ?? this.#before;
      if (target instanceof HTMLElement) target.focus();
    }
    element.inert = true;
    const end = () => {
      element.remove();
      if (messages.length === 0 && this.#box.matches(":popover-open"))
        this.#box.hidePopover();
    };
    const leaving = this.#play(element, { opacity: 0 });
    if (leaving) leaving.onfinish = leaving.oncancel = end;
    else end();
  }

  /** Puts the box where it isn't inert, above everything open: into the top dialog, or back into the element. */
  #place = () => {
    const box = this.#box;
    const modal = topModal();
    const home = modal ?? (this.shadowRoot as ShadowRoot);
    box.classList.toggle("modal", Boolean(modal));
    if (box.parentNode !== home) {
      home.append(box);
      // WebKit fires no `pointerleave` for a box that moved from under the pointer.
      this.#hold(false);
    }
    if (this.#messages.length > 0 && !box.matches(":popover-open"))
      box.showPopover();
  };

  #hold(over: boolean) {
    this.#over = over;
    this.#wait();
  }

  /** Starts the time of `messages` over, or stops it while the pointer or the focus is on any. */
  #wait(messages = this.#messages) {
    const held = this.#over || this.#box.matches(":focus-within");
    for (const entry of messages) {
      clearTimeout(entry.timer);
      // A longer time than a timer holds would run out at once.
      if (!held && entry.duration > 0)
        entry.timer = setTimeout(
          () => this.#close(entry),
          Math.min(entry.duration, 2 ** 31 - 1),
        );
    }
  }

  /** Animates from script, since a stylesheet's animation starts over as the box moves. */
  #play(
    element: HTMLElement,
    keyframes: PropertyIndexedKeyframes,
  ): Animation | undefined {
    const style = getComputedStyle(this);
    const duration = milliseconds(
      style.getPropertyValue("--swell-motion-duration-base"),
    );
    if (!duration) return undefined;
    try {
      return element.animate(keyframes, {
        duration,
        easing: style.getPropertyValue("--swell-motion-easing"),
        fill: "forwards",
      });
    } catch {
      // An easing the browser can't parse throws; the message then shows and goes at once.
      return undefined;
    }
  }
}

defineElement("swell-toast", SwellToast);

declare global {
  interface HTMLElementTagNameMap {
    "swell-toast": SwellToast;
  }
}
