import { milliseconds } from "../../../runtime/css.ts";
import { defineElement, upgradeProperty } from "../../../runtime/define.ts";
import { SwellShadowElement } from "../../../runtime/element.ts";
import styles from "./button.css?inline";

type ButtonType = "submit" | "reset" | "button";

const TEMPLATE = `<span class="sweep" aria-hidden="true"></span><span class="spinner" aria-hidden="true"></span><svg class="check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg><slot name="start"></slot><slot></slot><slot name="end"></slot>`;

/** The shake of an invalid field (`swell-input-shake`): each offset with its shift in px. */
const SHAKE: Keyframe[] = [
  [0.1, -1],
  [0.2, 2],
  [0.3, -5],
  [0.4, 5],
  [0.5, -5],
  [0.6, 5],
  [0.7, -5],
  [0.8, 2],
  [0.9, -1],
].map(([offset, shift]) => ({ offset, transform: `translateX(${shift}px)` }));

/**
 * A button. It submits or resets the form it belongs to, like a native button.
 *
 * While `loading`, the button shows a spinner in place of its `start` content, hides its `end` content and ignores clicks; it keeps its focus.
 * With `success`, it is filled with the success color and shows a check in place of its icons and its spinner. It is inactive, as after a payment, but keeps its focus and doesn't fade.
 *
 * @tag swell-button
 * @slot - The label of the button.
 * @slot start - An icon before the label, drawn at 18px.
 * @slot end - An icon after the label, drawn at 18px; it moves toward the end on hover.
 * @attr {"primary" | "secondary"} variant - Which colors the button takes.
 * @attr {"filled" | "outline" | "plain"} appearance - How the button is drawn; the variant's setting by default.
 * @attr {"xsmall" | "small" | "medium" | "large"} size - How large the button is; `xsmall` fits an action inside a status message.
 * @attr {"submit" | "reset" | "button"} type - What the button does in a form; `submit` by default.
 * @attr {boolean} disabled - Removes the button from the tab order and ignores clicks.
 * @attr {boolean} loading - Shows a spinner, marks the button busy and ignores clicks; the button stays in the tab order.
 * @attr {boolean} success - Fills the button with the success color, draws a check and makes the button inactive; it keeps its tab stop and isn't busy.
 * @cssstate filled - The button is filled.
 * @cssstate outline - The button has an outline.
 * @cssstate plain - The button has neither a fill nor a border.
 */
export class SwellButton extends SwellShadowElement {
  static override group = "button";
  static override appearance = "button";
  static override styles = styles;
  static override template = TEMPLATE;
  static formAssociated = true;
  static override observedAttributes = [
    ...SwellShadowElement.observedAttributes,
    "disabled",
    "loading",
    "success",
  ];

  #formDisabled = false;
  #ownTabindex = false;
  #spacePressed = false;
  #shake: Animation | undefined;

  constructor() {
    super();
    this.addEventListener("click", this.#onClick, { capture: true });
    this.addEventListener("click", this.#onActivate);
    this.addEventListener("keydown", this.#onKeyDown);
    this.addEventListener("keyup", this.#onKeyUp);
  }

  get disabled(): boolean {
    return this.hasAttribute("disabled");
  }

  set disabled(value: boolean) {
    this.toggleAttribute("disabled", Boolean(value));
  }

  get loading(): boolean {
    return this.hasAttribute("loading");
  }

  set loading(value: boolean) {
    this.toggleAttribute("loading", Boolean(value));
  }

  get success(): boolean {
    return this.hasAttribute("success");
  }

  set success(value: boolean) {
    this.toggleAttribute("success", Boolean(value));
  }

  get type(): ButtonType {
    const type = this.getAttribute("type");
    return type === "reset" || type === "button" ? type : "submit";
  }

  set type(value: ButtonType) {
    this.setAttribute("type", value);
  }

  /** Shakes the button, as after a failed attempt to submit; each call starts the shake again. */
  shake(): void {
    this.#shake?.cancel();
    const style = getComputedStyle(this);
    const duration = milliseconds(
      style.getPropertyValue("--swell-motion-duration-slow"),
    );
    if (!duration) return;
    try {
      this.#shake = this.animate(SHAKE, {
        duration,
        easing: style.getPropertyValue("--swell-motion-easing"),
      });
    } catch {
      // An easing the browser can't parse throws; the button then stays still.
    }
  }

  override connectedCallback(): void {
    upgradeProperty(this, "disabled");
    upgradeProperty(this, "loading");
    upgradeProperty(this, "success");
    if (!this.hasAttribute("role")) this.setAttribute("role", "button");
    this.#syncDisabled();
    this.#syncLoading();
    super.connectedCallback();
  }

  formDisabledCallback(disabled: boolean): void {
    this.#formDisabled = disabled;
    this.#syncDisabled();
  }

  protected override update(name: string): void {
    if (name === "disabled" || name === "success") this.#syncDisabled();
    if (name === "loading" || name === "success") this.#syncLoading();
  }

  /** A successful button is done, so it isn't busy even while `loading` is still set. */
  #syncLoading() {
    if (this.loading && !this.success) this.setAttribute("aria-busy", "true");
    else this.removeAttribute("aria-busy");
  }

  get #inactive(): boolean {
    return this.disabled || this.#formDisabled;
  }

  /** A disabled button leaves the tab order; a successful one is inactive too, but keeps its tab stop so the focus stays. */
  #syncDisabled() {
    if (this.#inactive || this.success)
      this.setAttribute("aria-disabled", "true");
    else this.removeAttribute("aria-disabled");
    if (this.#inactive) {
      if (this.#ownTabindex) this.removeAttribute("tabindex");
      this.#ownTabindex = false;
    } else if (!this.hasAttribute("tabindex")) {
      this.setAttribute("tabindex", "0");
      this.#ownTabindex = true;
    }
  }

  /** Stops a click on an inactive, loading or successful button before any other listener sees it. */
  #onClick = (event: MouseEvent) => {
    if (!this.#inactive && !this.loading && !this.success) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  /** Runs the form action after the click has finished dispatching, unless a listener cancelled it, as a native button does. */
  #onActivate = (event: MouseEvent) => {
    setTimeout(() => {
      const form = this.internals.form;
      if (event.defaultPrevented || !form) return;
      if (this.type === "submit") form.requestSubmit();
      else if (this.type === "reset") form.reset();
    });
  };

  #onKeyDown = (event: KeyboardEvent) => {
    if (event.target !== this) return;
    if (event.key === "Enter") {
      event.preventDefault();
      if (!this.#inactive) this.click();
    } else if (event.key === " ") {
      event.preventDefault();
      this.#spacePressed = true;
    }
  };

  #onKeyUp = (event: KeyboardEvent) => {
    if (event.key !== " " || !this.#spacePressed) return;
    this.#spacePressed = false;
    if (!this.#inactive) this.click();
  };
}

defineElement("swell-button", SwellButton);

declare global {
  interface HTMLElementTagNameMap {
    "swell-button": SwellButton;
  }
}
