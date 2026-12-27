import { upgradeProperty } from "./define.ts";
import {
  createDescription,
  describe,
  nameControl,
  type Description,
} from "./description.ts";
import { cloneTemplate, SwellFieldElement } from "./element.ts";

type Control = HTMLInputElement | HTMLTextAreaElement;

/** The attributes a text field keeps on itself or turns into its label, hint and error. */
const OWN = [
  "label",
  "optional",
  "hint",
  "error",
  "invalid",
  "value",
  "placeholder",
  "aria-label",
];
/** The attributes a text field sets on its native control as they are. */
const FLAGS = ["disabled", "readonly", "required"];

const counts = new Map<string, number>();

/** Content that takes a press itself: the native control, and a host's links, buttons and fields in `start` or `end`. */
const INTERACTIVE =
  "a[href], button, input, select, textarea, label, [tabindex], [contenteditable]";

/**
 * A text field: a native control with its label, hint and error, rendered into light DOM.
 * Its shadow root only lays them out: the label above, the frame that draws the field around the control, and the hint and error under it.
 * A subclass names its control and the attributes it passes to it.
 */
export abstract class SwellTextFieldElement extends SwellFieldElement {
  static override appearance = "field";
  /** The shadow root's markup; a floating label goes into the frame's `control` slot, a label above into `label`. */
  static template = `<slot name="label"></slot><div part="frame"><slot name="control"></slot></div><slot name="hint"></slot><slot name="description"></slot>`;
  /** The tag of the native control. */
  static control: "input" | "textarea" = "input";
  /** The prefix of the classes and ids of the field's parts, such as `swell-input`. */
  static prefix = "";
  /** Attributes copied to the native control as they are. */
  static passed: string[] = [];
  /** Attributes the subclass handles itself, in `syncControl`. */
  static own: string[] = [];

  /** Every attribute a text field observes, for the subclass's `observedAttributes`. */
  static attributesOf(passed: string[], own: string[] = []): string[] {
    return [
      ...SwellFieldElement.observedAttributes,
      ...OWN,
      ...own,
      ...passed,
      ...FLAGS,
    ];
  }

  #control: Control | undefined;
  #label: HTMLLabelElement | undefined;
  #description: Description | undefined;
  #pending: string | undefined;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.append(cloneTemplate(this.#field));
    // A press anywhere in the frame focuses the control, as on a native field; the control and interactive content keep their press.
    root
      .querySelector('[part="frame"]')
      ?.addEventListener("mousedown", (event) => {
        if (this.disabled) return;
        for (const node of event.composedPath()) {
          if (node === this) break;
          if (node instanceof Element && node.matches(INTERACTIVE)) return;
        }
        event.preventDefault();
        this.#control?.focus();
      });
    root
      .querySelector('slot[name="hint"]')
      ?.addEventListener("slotchange", () => this.#describe());
    // Hiding the host's hint fires no `slotchange`; the field's own hint and error change `hidden` themselves, so only the host's hint counts.
    new MutationObserver((records) => {
      if (records.some((record) => (record.target as Element).slot === "hint"))
        this.#describe();
    }).observe(this, { attributeFilter: ["hidden"], subtree: true });
  }

  get #field(): typeof SwellTextFieldElement {
    return this.definition as typeof SwellTextFieldElement;
  }

  /** The current value of the field. */
  get value(): string {
    return this.#control
      ? this.#control.value
      : (this.#pending ?? this.getAttribute("value") ?? "");
  }

  set value(value: string) {
    const text = String(value ?? "");
    if (!this.#control) this.#pending = text;
    // A host that keeps the value itself sets it again after each key: the empty one of a date with a part left out would clear the other parts.
    else if (this.#control.value !== text) this.#control.value = text;
  }

  get disabled(): boolean {
    return this.hasAttribute("disabled");
  }

  set disabled(value: boolean) {
    this.toggleAttribute("disabled", Boolean(value));
  }

  get required(): boolean {
    return this.hasAttribute("required");
  }

  set required(value: boolean) {
    this.toggleAttribute("required", Boolean(value));
  }

  get readOnly(): boolean {
    return this.hasAttribute("readonly");
  }

  set readOnly(value: boolean) {
    this.toggleAttribute("readonly", Boolean(value));
  }

  get invalid(): boolean {
    return this.hasAttribute("invalid");
  }

  set invalid(value: boolean) {
    this.toggleAttribute("invalid", Boolean(value));
  }

  get name(): string {
    return this.getAttribute("name") ?? "";
  }

  set name(value: string) {
    this.setAttribute("name", value);
  }

  override focus(options?: FocusOptions): void {
    this.#control?.focus(options);
  }

  override connectedCallback(): void {
    for (const name of [
      "value",
      "disabled",
      "required",
      "readOnly",
      "invalid",
      "name",
    ])
      upgradeProperty(this, name);
    super.connectedCallback();
  }

  /** Sets up the native control once it is created, such as its listeners. */
  protected setUpControl(_control: Control): void {}

  /** Applies an attribute from the subclass's `own` list to the native control. */
  protected syncControl(_name: string, _control: Control): void {}

  protected override render(): void {
    const { control: tag, prefix } = this.#field;
    const cloned = this.querySelector<Control>(`.${prefix}-control`);
    if (cloned && cloned.value !== cloned.defaultValue)
      this.#pending ??= cloned.value;
    const count = (counts.get(prefix) ?? 0) + 1;
    counts.set(prefix, count);
    const id = `${prefix}-${count}`;
    this.#label = document.createElement("label");
    this.#label.className = `${prefix}-label`;
    this.#label.htmlFor = id;
    this.#control = document.createElement(tag);
    this.#control.className = `${prefix}-control`;
    this.#control.id = id;
    this.#control.slot = "control";
    this.setUpControl(this.#control);
    this.#description = createDescription(prefix, id);
    this.#description.hint.slot = "description";
    this.#description.error.slot = "description";
    for (const name of ["label", "control", "hint", "error"])
      this.querySelector(`:scope > .${prefix}-${name}`)?.remove();
    this.prepend(this.#label, this.#control);
    this.append(this.#description.hint, this.#description.error);
    for (const name of this.#names()) this.#sync(name);
    if (this.#pending !== undefined) {
      this.#control.value = this.#pending;
      this.#pending = undefined;
    }
  }

  protected override updateStates(): void {
    super.updateStates();
    if (this.#label)
      this.#label.slot = this.internals.states.has("floating")
        ? "control"
        : "label";
  }

  protected override update(name: string): void {
    if (this.#control && this.#names().includes(name)) this.#sync(name);
  }

  #names(): string[] {
    return [...OWN, ...this.#field.own, ...this.#field.passed, ...FLAGS];
  }

  #sync(name: string) {
    const control = this.#control as Control;
    const value = this.getAttribute(name);
    if (FLAGS.includes(name)) control.toggleAttribute(name, value !== null);
    else if (this.#field.passed.includes(name)) {
      if (value === null) control.removeAttribute(name);
      else control.setAttribute(name, value);
    } else if (this.#field.own.includes(name)) this.syncControl(name, control);
    else if (name === "value") control.defaultValue = value ?? "";
    else if (name === "placeholder") control.placeholder = value ?? " ";
    else if (name === "label" || name === "optional") this.#syncLabel();
    else if (name === "aria-label") nameControl(this, control);
    else this.#describe();
  }

  /** Shows the hint and the error; the host's content in the `hint` slot, unless hidden, takes the place of the `hint` text and gets an id if it has none. */
  #describe() {
    const control = this.#control;
    if (!control) return;
    const hint =
      this.querySelector<HTMLElement>(':scope > [slot="hint"]:not([hidden])') ??
      undefined;
    if (hint && !hint.id) hint.id = `${control.id}-hint-content`;
    describe(this, control, this.#description as Description, hint);
  }

  /** Writes the label and, after a space, the host's optional marker, which joins the field's name. */
  #syncLabel() {
    const label = this.#label as HTMLLabelElement;
    const text = this.getAttribute("label") ?? "";
    const optional = this.getAttribute("optional");
    label.textContent = text;
    label.hidden = !text;
    if (this.hasAttribute("aria-label"))
      nameControl(this, this.#control as Control);
    if (!text || !optional) return;
    const marker = document.createElement("span");
    marker.className = `${this.#field.prefix}-optional`;
    marker.textContent = ` ${optional}`;
    label.append(marker);
  }
}
