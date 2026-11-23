import { resolveSetting } from "../../../runtime/config.ts";
import { milliseconds } from "../../../runtime/css.ts";
import { defineElement, upgradeProperty } from "../../../runtime/define.ts";
import {
  clickOnKeys,
  SwellShadowElement,
  syncTabStop,
} from "../../../runtime/element.ts";
import styles from "./button.css?inline";

type ButtonType = "submit" | "reset" | "button";

/** The attributes the anchor takes from the element: its own `aria-label` names a link of an icon alone. */
const PASSED = ["href", "target", "rel", "aria-label"];

const TEMPLATE = `<span class="spinner" aria-hidden="true"></span><svg class="check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg><slot name="start"></slot><slot></slot><slot name="end"></slot>`;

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
 * With `href` it is a link that looks like the button: an anchor in its shadow root fills it inside the border, takes the focus and follows the link, named by the element's own `aria-label`, or else by its content; `type`, `disabled`, `loading` and `success` belong to the button without `href`.
 * `role="button"` and `tabindex="0"` count as the kit's and leave when `href` comes; any other role or tabindex is the host's and stays.
 *
 * While `loading`, the button shows a spinner in place of its `start` content, hides its `end` content and ignores clicks; it keeps its focus.
 * With `success`, it is filled with the success color and shows a check in place of its icons and its spinner. It is inactive, as after a payment, but keeps its focus and doesn't fade.
 *
 * @tag swell-button
 * @slot - The label of the button.
 * @slot start - An icon before the label, drawn 4px larger than the text.
 * @slot end - An icon after the label, drawn 4px larger than the text; it moves toward the end on hover.
 * @attr {string} variant - Which palette of `color` the button takes its colors from: `secondary`, or a variant of the host's own; without it, the button's own.
 * @attr {"filled" | "outline" | "plain"} appearance - How the button is drawn; the variant's setting by default.
 * @attr {"xsmall" | "small" | "medium" | "large" | "xlarge"} size - How large the button is; `medium` by default. `xsmall` fits an action inside a status message.
 * @attr {"pill"} shape - Rounds the corners fully, in every variant, appearance and size, whatever the corner radius of the host's buttons.
 * @attr {string} href - Where the button leads; with it the element is a link, named by its own `aria-label`, or else by its content.
 * @attr {string} target - Where to open the link.
 * @attr {string} rel - How the link's target relates to the page.
 * @attr {"submit" | "reset" | "button"} type - What the button does in a form; `submit` by default.
 * @attr {boolean} disabled - Removes the button from the tab order and ignores clicks.
 * @attr {boolean} loading - Shows a spinner, marks the button busy and ignores clicks; the button stays in the tab order.
 * @attr {boolean} success - Fills the button with the success color, draws a check and makes the button inactive; it keeps its tab stop and isn't busy.
 * @cssstate filled - The button is filled.
 * @cssstate outline - The button has an outline.
 * @cssstate plain - The button has neither a fill nor a border at rest; under the pointer it takes the quiet fill.
 * @cssstate outline-fill - An outline button takes the quiet fill under the pointer, as the `button.outline.hover` setting says.
 * @cssstate press-sink - A press moves the button down half a pixel in place of shrinking it, as the `button.press` setting says.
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
    ...PASSED,
  ];

  #formDisabled = false;
  #shake: Animation | undefined;

  constructor() {
    super();
    this.addEventListener("click", this.#onClick, { capture: true });
    this.addEventListener("click", this.#onActivate);
    clickOnKeys(this, () => this.#inactive);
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
    this.#syncLink();
    this.#syncLoading();
    super.connectedCallback();
  }

  formDisabledCallback(disabled: boolean): void {
    this.#formDisabled = disabled;
    this.#syncDisabled();
  }

  /** Focuses the anchor with `href`, and the button itself without it. */
  override focus(options?: FocusOptions): void {
    const anchor = this.shadowRoot?.querySelector("a");
    if (anchor) anchor.focus(options);
    else super.focus(options);
  }

  /** `outline-fill` when the `button.outline.hover` setting gives outline buttons the quiet fill under the pointer. */
  protected override extraStates(): string[] {
    return [
      ...(resolveSetting("button.outline", "hover") === "fill"
        ? ["outline-fill"]
        : []),
      ...(resolveSetting("button", "press") === "sink" ? ["press-sink"] : []),
    ];
  }

  protected override update(name: string): void {
    if (PASSED.includes(name)) this.#syncLink();
    if (name === "disabled" || name === "success") this.#syncDisabled();
    if (name === "loading" || name === "success") this.#syncLoading();
  }

  /** A successful button is done, so it isn't busy even while `loading` is still set. */
  #syncLoading() {
    if (this.loading && !this.success && !this.hasAttribute("href"))
      this.setAttribute("aria-busy", "true");
    else this.removeAttribute("aria-busy");
  }

  get #inactive(): boolean {
    return this.disabled || this.#formDisabled;
  }

  /** A disabled button leaves the tab order; a successful one is inactive too, but keeps its tab stop so the focus stays. A link's anchor holds its tab stop. */
  #syncDisabled() {
    const link = this.hasAttribute("href");
    if (!link && (this.#inactive || this.success))
      this.setAttribute("aria-disabled", "true");
    else this.removeAttribute("aria-disabled");
    syncTabStop(this, !link && !this.#inactive);
  }

  /** Wraps the content in an anchor with the passed attributes while the element has `href`, and unwraps it without; the focus stays. */
  #syncLink() {
    const root = this.shadowRoot as ShadowRoot;
    const href = this.hasAttribute("href");
    const focused =
      (this.getRootNode() as Document | ShadowRoot).activeElement === this;
    if (!href && !this.hasAttribute("role"))
      this.setAttribute("role", "button");
    else if (href && this.getAttribute("role") === "button")
      this.removeAttribute("role");
    this.#syncDisabled();
    let anchor = root.querySelector("a");
    if (href) {
      if (!anchor) {
        anchor = this.ownerDocument.createElement("a");
        anchor.append(...root.childNodes);
        root.append(anchor);
      }
      for (const name of PASSED) {
        const value = this.getAttribute(name);
        if (value === null) anchor.removeAttribute(name);
        else anchor.setAttribute(name, value);
      }
    } else anchor?.replaceWith(...anchor.childNodes);
    if (focused) this.focus({ preventScroll: true });
  }

  /** Stops a click on an inactive, loading or successful button before any other listener sees it. */
  #onClick = (event: MouseEvent) => {
    if (this.hasAttribute("href")) return;
    if (!this.#inactive && !this.loading && !this.success) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  /** Runs the form action after the click has finished dispatching, unless a listener cancelled it, as a native button does. */
  #onActivate = (event: MouseEvent) => {
    setTimeout(() => {
      const form = this.internals.form;
      if (event.defaultPrevented || !form || this.hasAttribute("href")) return;
      if (this.type === "submit") form.requestSubmit();
      else if (this.type === "reset") form.reset();
    });
  };
}

defineElement("swell-button", SwellButton);

declare global {
  interface HTMLElementTagNameMap {
    "swell-button": SwellButton;
  }
}
