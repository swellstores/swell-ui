import { defineElement, upgradeProperty } from "../../../runtime/define.ts";
import {
  createDescription,
  describe,
  type Description,
} from "../../../runtime/description.ts";
import {
  fieldStates,
  labelPosition,
  SwellShadowElement,
} from "../../../runtime/element.ts";
import { follow, place } from "../../../runtime/popup.ts";
import { listStates, optionList, SwellSelectOption } from "./select-option.ts";
import styles from "./select.css?inline";

const CHEVRON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>`;

const TEMPLATE = `
  <div class="box">
    <div class="label" id="label" hidden></div>
    <div class="field" role="combobox" tabindex="0" aria-haspopup="listbox" aria-controls="list" aria-expanded="false">
      <span class="value" hidden><span class="start" aria-hidden="true"></span><span class="text"></span></span>
      <span class="placeholder"></span>
      <span class="chevron" aria-hidden="true">${CHEVRON}</span>
    </div>
  </div>
  <div class="list" id="list" role="listbox" popover="auto"><slot></slot></div>
  <select class="autofill" hidden></select>`;

/** How long typed letters keep adding to one search, in ms. */
const SEARCH_TIME = 500;
/** How many options PageUp and PageDown move. */
const PAGE = 10;

let message: string | undefined;

/** The browser's own message for a required select without a choice, in the browser's language. */
function requiredMessage(): string {
  if (message === undefined) {
    const form = document.createElement("form");
    const probe = document.createElement("select");
    probe.required = true;
    form.append(probe);
    message = probe.validationMessage;
  }
  return message;
}

/**
 * A select: a field that opens a list of its `<swell-select-option>` children and shows the chosen one, with its start content; an svg there is drawn 4px larger than the text, in the quiet color.
 * It holds the choice and takes part in its form.
 * Typing goes to the option whose label starts with the typed text, as on a native select: keys typed within half a second, spaces included, form one search.
 *
 * @tag swell-select
 * @slot - The options, `<swell-select-option>` elements; a hidden one stays out of the list and the choice.
 * @attr {string} label - The label of the field. Without it, the select takes its name from its own `aria-label`.
 * @attr {string} optional - A marker after the label, such as `(optional)`, in the host's language; it joins the select's name.
 * @attr {string} hint - Help text under the field.
 * @attr {string} error - The error shown while the select is invalid.
 * @attr {boolean} invalid - Marks the select invalid and shows the error.
 * @attr {string} name - The name sent with the form.
 * @attr {string} value - The value of the option chosen by default.
 * @attr {string} placeholder - Text shown while nothing is chosen.
 * @attr {boolean} required - The form can't be sent until an option is chosen.
 * @attr {boolean} disabled - Disables the select.
 * @attr {string} autocomplete - The browser's autofill hint, such as `country` or `address-level1`, as on a native select: autofill picks the enabled option whose value or label matches the saved one, which counts as the user's choice and fires `input` and `change`.
 * @attr {"outline" | "filled" | "underline"} appearance - How the field is drawn; the configured setting by default.
 * @attr {"xsmall" | "small" | "medium" | "large" | "xlarge"} size - How large the field is; `medium` by default. At `xsmall` the label sits above the field.
 * @fires input - The user chose another option.
 * @fires change - The user chose another option, after `input`.
 * @cssstate outline - The field has a border on all sides.
 * @cssstate filled - The field has a fill and a bottom border.
 * @cssstate underline - The field has a bottom border.
 * @cssstate above - The label sits above the field.
 * @cssstate floating - The label floats inside the field.
 * @cssstate empty - Nothing is chosen.
 * @cssstate open - The list is open.
 * @cssstate menu - The list lays out its options as a menu, as the `select.list.appearance` setting says.
 * @cssstate invalid-focus - A focused invalid field takes the focus ring of a valid one, as the `field.invalid.focus` setting says.
 */
export class SwellSelect extends SwellShadowElement {
  static override appearance = "field";
  static override styles = styles;
  static override template = TEMPLATE;
  static formAssociated = true;
  static override observedAttributes = [
    ...SwellShadowElement.observedAttributes,
    "label",
    "optional",
    "hint",
    "error",
    "invalid",
    "name",
    "value",
    "placeholder",
    "required",
    "disabled",
    "autocomplete",
    "aria-label",
  ];

  #label: HTMLElement;
  #field: HTMLElement;
  #value: HTMLElement;
  #start: HTMLElement;
  #text: HTMLElement;
  #placeholder: HTMLElement;
  #list: HTMLElement;
  #slot: HTMLSlotElement;
  /** A hidden native select with the options, which browser autofill fills; it has options only with `autocomplete`. */
  #autofill: HTMLSelectElement;
  #mirrorQueued = false;
  #description: Description;
  /** The choice made since the last reset, or `undefined` to follow the `value` attribute. */
  #chosen: string | undefined;
  #empty = true;
  #open = false;
  /** The chosen option as of the last full pass. */
  #current: SwellSelectOption | undefined;
  /** Whether the list was open when the pointer went down on the field; its light dismiss closes it before the click. */
  #openOnPress = false;
  #unfollow: (() => void) | undefined;
  #search = "";
  #searchTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    super();
    const root = this.shadowRoot as ShadowRoot;
    const find = (name: string) =>
      root.querySelector(`.${name}`) as HTMLElement;
    this.#label = find("label");
    this.#field = find("field");
    this.#value = find("value");
    this.#start = find("start");
    this.#text = find("text");
    this.#placeholder = find("placeholder");
    this.#list = find("list");
    this.#slot = root.querySelector("slot") as HTMLSlotElement;
    this.#autofill = root.querySelector(".autofill") as HTMLSelectElement;
    // Autofill's input would leave the shadow root as the select's own; the select fires its own after the change.
    this.#autofill.addEventListener("input", (event) =>
      event.stopPropagation(),
    );
    this.#autofill.addEventListener("change", () => {
      // The first native option stands for no choice, so the rest line up with the enabled options.
      const option = this.#enabled()[this.#autofill.selectedIndex - 1];
      if (option && !this.#inactive) this.#commit(option);
    });
    this.#description = createDescription("swell-select", "field");
    find("box").after(this.#description.hint, this.#description.error);
    this.#slot.addEventListener("slotchange", () => this.#sync());
    this.#field.addEventListener("pointerdown", () => {
      this.#openOnPress = this.#open;
      addEventListener("pointerup", this.#release, { capture: true });
      addEventListener("pointercancel", this.#release, { capture: true });
    });
    this.#field.addEventListener("click", () => this.#toggle());
    this.#label.addEventListener("click", () => {
      if (!this.#inactive) this.#field.focus();
    });
    // A press on the list's padding or border keeps the focus on the option.
    this.#list.addEventListener("mousedown", (event) => {
      if (event.target === this.#list) event.preventDefault();
    });
    this.#list.addEventListener("beforetoggle", (event) =>
      this.#syncOpen(event.newState === "open"),
    );
    this.addEventListener("keydown", this.#onKeyDown);
    this.addEventListener("focusout", this.#onFocusOut);
    optionList.link(this, {
      choose: (option) => {
        if (option instanceof SwellSelectOption) this.#choose(option);
      },
      refresh: (option) => {
        if (option instanceof SwellSelectOption) this.#refresh(option);
      },
    });
    // One observer for the content of every option, which their labels and values come from; an option's own attributes are its and the select's to set.
    new MutationObserver((records) => {
      const changed = new Set<SwellSelectOption>();
      for (const record of records) {
        if (record.target === this) continue;
        let node: Node | null = record.target;
        while (node && node.parentNode !== this) node = node.parentNode;
        if (
          node instanceof SwellSelectOption &&
          !(record.type === "attributes" && node === record.target)
        )
          changed.add(node);
      }
      for (const option of changed) this.#refresh(option);
    }).observe(this, {
      childList: true,
      characterData: true,
      attributes: true,
      subtree: true,
    });
  }

  /** The value of the chosen option. */
  get value(): string {
    return this.#choice ?? "";
  }

  set value(value: string) {
    this.#chosen = String(value);
    this.#sync();
  }

  get name(): string {
    return this.getAttribute("name") ?? "";
  }

  set name(value: string) {
    this.setAttribute("name", value);
  }

  get required(): boolean {
    return this.hasAttribute("required");
  }

  set required(value: boolean) {
    this.toggleAttribute("required", Boolean(value));
  }

  get disabled(): boolean {
    return this.hasAttribute("disabled");
  }

  set disabled(value: boolean) {
    this.toggleAttribute("disabled", Boolean(value));
  }

  get invalid(): boolean {
    return this.hasAttribute("invalid");
  }

  set invalid(value: boolean) {
    this.toggleAttribute("invalid", Boolean(value));
  }

  get form(): HTMLFormElement | null {
    return this.internals.form;
  }

  get validity(): ValidityState {
    return this.internals.validity;
  }

  get validationMessage(): string {
    return this.internals.validationMessage;
  }

  get willValidate(): boolean {
    return this.internals.willValidate;
  }

  checkValidity(): boolean {
    return this.internals.checkValidity();
  }

  reportValidity(): boolean {
    return this.internals.reportValidity();
  }

  override focus(options?: FocusOptions): void {
    this.#field.focus(options);
  }

  override connectedCallback(): void {
    for (const name of ["value", "name", "required", "disabled", "invalid"])
      upgradeProperty(this, name);
    super.connectedCallback();
    this.#sync();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    // A popover that leaves the page closes without `beforetoggle` in Firefox and WebKit.
    this.#syncOpen(false);
  }

  formResetCallback(): void {
    this.#chosen = undefined;
    this.#sync();
  }

  formDisabledCallback(): void {
    this.#sync();
  }

  formStateRestoreCallback(state: unknown): void {
    if (typeof state !== "string") return;
    this.#chosen = state;
    this.#sync();
  }

  protected override update(): void {
    this.#sync();
  }

  protected override extraStates(): string[] {
    const position = labelPosition(this);
    return [
      ...(position ? [position] : []),
      ...(this.#empty ? ["empty"] : []),
      ...(this.#open ? ["open"] : []),
      ...listStates(),
      ...fieldStates(),
    ];
  }

  /** The chosen value, or `null` when nothing is chosen; an option whose value is empty is a choice of its own. */
  get #choice(): string | null {
    return this.#chosen ?? this.getAttribute("value");
  }

  get #inactive(): boolean {
    return this.matches(":disabled");
  }

  /** The first option on show as of the last pass. */
  #first: SwellSelectOption | undefined;

  #options(): SwellSelectOption[] {
    return this.#slot
      .assignedElements()
      .filter(
        (element): element is SwellSelectOption =>
          element instanceof SwellSelectOption && !element.hidden,
      );
  }

  #enabled(): SwellSelectOption[] {
    return this.#options().filter((option) => !option.disabled);
  }

  #chosenOption(): SwellSelectOption | undefined {
    return this.#enabled().find((option) => option.selected);
  }

  #toggle() {
    const wasOpen = this.#openOnPress || this.#open;
    this.#openOnPress = false;
    if (wasOpen) this.#hide(true);
    else this.#show(this.#chosenOption() ?? this.#enabled()[0]);
  }

  /** Opens the list and moves the focus to `option`. */
  #show(option: SwellSelectOption | undefined) {
    if (this.#inactive) return;
    if (!this.#open) this.#list.showPopover();
    this.#place();
    option?.focus();
  }

  /** Closes the list; `focusField` returns the focus to the field. */
  #hide(focusField: boolean) {
    if (this.#open) this.#list.hidePopover();
    if (focusField) this.#field.focus();
  }

  #syncOpen(open: boolean) {
    if (open === this.#open) return;
    this.#open = open;
    this.#field.setAttribute("aria-expanded", String(open));
    this.#unfollow?.();
    this.#unfollow = open ? follow(this.#place) : undefined;
    this.updateStates();
  }

  /** Places the list under the field, or above it when there is more room there; the class picks the entrance's side. */
  #place = () => {
    this.#list.classList.toggle("above", place(this.#field, this.#list, this));
  };

  /** Forgets the press on the field once its click, if any, has run. */
  #release = () => {
    removeEventListener("pointerup", this.#release, { capture: true });
    removeEventListener("pointercancel", this.#release, { capture: true });
    setTimeout(() => (this.#openOnPress = false));
  };

  /**
   * The option that `letter` leads to: typed letters within a moment form one search, from the focused option on.
   * One letter typed again cycles through the options that start with it, as a native select does.
   */
  #match(letter: string, from: SwellSelectOption | undefined) {
    clearTimeout(this.#searchTimer);
    this.#search += letter.toLowerCase();
    this.#searchTimer = setTimeout(() => (this.#search = ""), SEARCH_TIME);
    const search = this.#search;
    const term = [...search].every((each) => each === search[0])
      ? search.charAt(0)
      : search;
    const enabled = this.#enabled();
    const index = from ? enabled.indexOf(from) : -1;
    const start = term.length === 1 ? index + 1 : Math.max(index, 0);
    return [...enabled.slice(start), ...enabled.slice(0, start)].find(
      (option) => option.label.toLowerCase().startsWith(term),
    );
  }

  #onKeyDown = (event: KeyboardEvent) => {
    if (this.#inactive || event.defaultPrevented) return;
    const target = event.target;
    if (target === this) this.#onFieldKey(event);
    else if (
      target instanceof SwellSelectOption &&
      target.parentElement === this
    )
      this.#onOptionKey(event, target);
  };

  #onFieldKey(event: KeyboardEvent) {
    const enabled = this.#enabled();
    const chosen = this.#chosenOption() ?? enabled[0];
    const { key } = event;
    let option: SwellSelectOption | undefined;
    if (this.#letter(event))
      option = this.#match(key, this.#chosenOption()) ?? chosen;
    else if (["Enter", " ", "ArrowDown", "ArrowUp"].includes(key))
      option = chosen;
    else if (key === "Home") option = enabled[0];
    else if (key === "End") option = enabled.at(-1);
    else return;
    event.preventDefault();
    this.#show(option);
  }

  #onOptionKey(event: KeyboardEvent, option: SwellSelectOption) {
    const enabled = this.#enabled();
    const index = enabled.indexOf(option);
    const { key } = event;
    let next: SwellSelectOption | undefined;
    if (this.#letter(event)) next = this.#match(key, option);
    else if (key === "ArrowUp" && event.altKey) {
      event.preventDefault();
      this.#choose(option);
      return;
    } else if (key === "ArrowDown")
      next = enabled[Math.min(index + 1, enabled.length - 1)];
    else if (key === "ArrowUp") next = enabled[Math.max(index - 1, 0)];
    else if (key === "PageDown")
      next = enabled[Math.min(index + PAGE, enabled.length - 1)];
    else if (key === "PageUp") next = enabled[Math.max(index - PAGE, 0)];
    else if (key === "Home") next = enabled[0];
    else if (key === "End") next = enabled.at(-1);
    else if (key === "Enter" || key === " ") {
      event.preventDefault();
      this.#choose(option);
      return;
    } else if (key === "Escape") {
      event.preventDefault();
      this.#hide(true);
      return;
    } else if (key === "Tab") {
      this.#hide(false);
      // The field comes just before the options: step onto it, so Shift+Tab goes on past the select.
      if (event.shiftKey) this.#field.focus();
      return;
    } else return;
    event.preventDefault();
    next?.focus();
  }

  /** Whether a key types a letter for the search: a space too while a search goes on, as in "United States". */
  #letter(event: KeyboardEvent): boolean {
    return (
      event.key.length === 1 &&
      (event.key !== " " || this.#search !== "") &&
      !event.altKey &&
      !event.ctrlKey &&
      !event.metaKey
    );
  }

  /** Closes the list when the focus leaves both the field and the options. */
  #onFocusOut = (event: FocusEvent) => {
    const next = event.relatedTarget;
    if (next instanceof Node && this.contains(next)) return;
    this.#hide(false);
  };

  #choose(option: SwellSelectOption) {
    if (this.#inactive || option.disabled) return;
    this.#hide(true);
    this.#commit(option);
  }

  /** Makes `option` the user's choice and tells the page. */
  #commit(option: SwellSelectOption) {
    if (option.value === this.#choice) return;
    this.#chosen = option.value;
    this.#sync();
    this.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    this.dispatchEvent(new Event("change", { bubbles: true }));
  }

  /**
   * Applies a change of one option. An option that neither is nor becomes the chosen one changes only itself and the options it makes or stops being first,
   * so adding many options costs one pass, not one pass per option.
   */
  #refresh(option: SwellSelectOption) {
    const choice = this.#choice;
    if (
      option === this.#current ||
      (choice !== null && option.value === choice)
    )
      this.#sync();
    else if (option.parentElement === this) {
      const first = this.#firstShown();
      for (const each of new Set([option, this.#first, first]))
        if (each?.parentElement === this) this.#syncOption(each, first);
      this.#first = first;
      this.#mirror();
    }
  }

  /** Copies the enabled options and the choice into the autofill select, once for a batch of changes. */
  #mirror() {
    if (this.#mirrorQueued) return;
    this.#mirrorQueued = true;
    queueMicrotask(() => {
      this.#mirrorQueued = false;
      const given = this.getAttribute("autocomplete");
      const hint = given?.toLowerCase() === "off" ? null : given;
      const target = this.#autofill;
      if (hint) target.setAttribute("autocomplete", hint);
      else target.removeAttribute("autocomplete");
      target.disabled = this.#inactive;
      // The empty option stands for no choice, so autofill's value is always a change.
      target.replaceChildren(
        ...(hint
          ? [
              new Option("", ""),
              ...this.#enabled().map(
                (option) =>
                  new Option(
                    option.label,
                    option.value,
                    false,
                    option === this.#current,
                  ),
              ),
            ]
          : []),
      );
    });
  }

  /** The first option on show, found by walking the children, so one option's change needs no pass over all of them. */
  #firstShown(): SwellSelectOption | undefined {
    let child = this.firstElementChild;
    // Only children of the default slot are options, as for the full pass.
    while (
      child &&
      !(child instanceof SwellSelectOption && !child.hidden && !child.slot)
    )
      child = child.nextElementSibling;
    return child instanceof SwellSelectOption ? child : undefined;
  }

  /** Tells an option whether it is chosen, disabled and the first on show; a hidden option is neither chosen nor first. */
  #syncOption(option: SwellSelectOption, first: SwellSelectOption | undefined) {
    optionList.sync(option, {
      selected: !option.hidden && option === this.#current,
      disabled: option.disabled,
      first: option === first,
    });
  }

  #sync() {
    const options = this.#options();
    const choice = this.#choice;
    const inactive = this.#inactive;
    const chosen =
      choice === null
        ? undefined
        : options.find((option) => option.value === choice);
    this.#current = chosen;
    this.#first = options[0];
    for (const option of this.#slot.assignedElements())
      if (option instanceof SwellSelectOption)
        this.#syncOption(option, this.#first);
    const sent = chosen && !chosen.disabled && !inactive ? chosen : undefined;
    this.internals.setFormValue(sent ? choice : null, choice);
    if (this.required && !sent)
      this.internals.setValidity(
        { valueMissing: true },
        requiredMessage(),
        this.#field,
      );
    else this.internals.setValidity({});
    this.#syncField(chosen, inactive);
    this.#mirror();
  }

  #syncField(chosen: SwellSelectOption | undefined, inactive: boolean) {
    this.#value.hidden = !chosen;
    this.#placeholder.hidden = Boolean(chosen);
    this.#text.textContent = chosen?.label ?? "";
    this.#start.replaceChildren(
      ...[...(chosen?.querySelectorAll(":scope > [slot=start]") ?? [])].map(
        (node) => {
          const copy = node.cloneNode(true) as Element;
          copy.removeAttribute("slot");
          return copy;
        },
      ),
    );
    this.#placeholder.textContent = this.getAttribute("placeholder") ?? "";
    const label = this.getAttribute("label") ?? "";
    const name = this.getAttribute("aria-label");
    const optional = this.getAttribute("optional");
    this.#label.textContent = label;
    this.#label.hidden = !label;
    if (label && optional) {
      const marker = document.createElement("span");
      marker.className = "optional";
      marker.textContent = ` ${optional}`;
      this.#label.append(marker);
    }
    for (const element of [this.#field, this.#list]) {
      if (label) element.setAttribute("aria-labelledby", "label");
      else element.removeAttribute("aria-labelledby");
      if (!label && name) element.setAttribute("aria-label", name);
      else element.removeAttribute("aria-label");
    }
    if (this.required) this.#field.setAttribute("aria-required", "true");
    else this.#field.removeAttribute("aria-required");
    if (inactive) {
      this.#field.setAttribute("aria-disabled", "true");
      this.#field.removeAttribute("tabindex");
      const focused = document.activeElement;
      if (
        focused instanceof SwellSelectOption &&
        focused.parentElement === this
      )
        focused.blur();
      if (this.#open) this.#list.hidePopover();
    } else {
      this.#field.removeAttribute("aria-disabled");
      this.#field.tabIndex = 0;
    }
    describe(this, this.#field, this.#description);
    this.#empty = !chosen;
    this.updateStates();
  }
}

defineElement("swell-select", SwellSelect);

declare global {
  interface HTMLElementTagNameMap {
    "swell-select": SwellSelect;
  }
}
