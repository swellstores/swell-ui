import { onChange, resolveSetting, themeSheet } from "./config.ts";
import { SETTINGS } from "./tokens.generated.ts";
import { takesVariant, variantSheet } from "./variants.ts";

const sheets = new WeakMap<object, CSSStyleSheet>();

function sheetOf(element: typeof SwellElement): CSSStyleSheet {
  let sheet = sheets.get(element);
  if (!sheet) {
    sheet = new CSSStyleSheet();
    sheet.replaceSync(element.styles);
    sheets.set(element, sheet);
  }
  return sheet;
}

const templates = new WeakMap<object, HTMLTemplateElement>();

/** A copy of the markup of a class's shadow root, its static `template`, parsed once per class. */
export function cloneTemplate(owner: { template: string }): DocumentFragment {
  let template = templates.get(owner);
  if (!template) {
    template = document.createElement("template");
    template.innerHTML = owner.template;
    templates.set(owner, template);
  }
  return template.content.cloneNode(true) as DocumentFragment;
}

let hidden: CSSStyleSheet | undefined;

/** The browser's `[hidden]` rule loses to a component's own `display`, so every shadow root brings it back. */
function hiddenSheet(): CSSStyleSheet {
  if (!hidden) {
    hidden = new CSSStyleSheet();
    hidden.replaceSync(":host([hidden]) { display: none !important; }");
  }
  return hidden;
}

/** The base of every Swell UI element: it turns the appearance into a custom state. */
export abstract class SwellElement extends HTMLElement {
  /** The token group whose attribute values the element supports, such as `button`. */
  static group: string | null = null;
  /** The settings node of the element's appearance, such as `button` or `field`. */
  static appearance: string | null = null;
  /** Appearances the element takes from its `appearance` attribute only, beyond the values of its setting, such as the radio's `segmented`. */
  static appearances: string[] = [];
  /** The component's CSS, imported with `?inline`. */
  static styles = "";
  static observedAttributes = ["variant", "appearance", "size", "type"];

  protected readonly internals: ElementInternals;
  #states: string[] = [];
  #unsubscribe: (() => void) | undefined;

  constructor() {
    super();
    this.internals = this.attachInternals();
  }

  protected get definition(): typeof SwellElement {
    return this.constructor as typeof SwellElement;
  }

  connectedCallback(): void {
    if (themeSheet) adopt(this.getRootNode(), themeSheet);
    this.#unsubscribe ??= onChange(() => this.updateStates());
    this.updateStates();
  }

  disconnectedCallback(): void {
    this.#unsubscribe?.();
    this.#unsubscribe = undefined;
  }

  attributeChangedCallback(
    name: string,
    previous: string | null,
    value: string | null,
  ): void {
    if (previous === value) return;
    if (name === "variant" || name === "appearance" || name === "size")
      this.updateStates();
    this.update(name);
  }

  /** Called when an observed attribute changes. */
  protected update(_name: string): void {}

  /** The element whose `appearance` and `variant` attributes set this element's appearance: the element itself, or a radio option's group. */
  protected appearanceSource(): Element {
    return this;
  }

  /** States beyond the appearance, such as the label position of a field. */
  protected extraStates(): string[] {
    return [];
  }

  protected stylesheet(): CSSStyleSheet {
    return sheetOf(this.definition);
  }

  protected updateStates(): void {
    const appearance = this.#appearance();
    const next = [...(appearance ? [appearance] : []), ...this.extraStates()];
    for (const state of this.#states)
      if (!next.includes(state)) this.internals.states.delete(state);
    for (const state of next) this.internals.states.add(state);
    this.#states = next;
  }

  #appearance(): string | undefined {
    const { appearance: node, group } = this.definition;
    if (!node) return undefined;
    const values = [
      ...(SETTINGS[`${node}.appearance`]?.values ?? []),
      ...this.definition.appearances,
    ];
    const source = this.appearanceSource();
    const attribute = source.getAttribute("appearance");
    if (attribute && values.includes(attribute)) return attribute;
    const variant = source.getAttribute("variant");
    if (variant && takesVariant(group, variant)) {
      const own = resolveSetting(`${node}.${variant}`, "appearance");
      if (own) return own;
    }
    return resolveSetting(node, "appearance");
  }
}

/** Where a field's label sits: from the `field.label.position` setting, and above at size `xsmall`, which has no room for a floating label. */
export function labelPosition(field: Element): string | undefined {
  return field.getAttribute("size") === "xsmall"
    ? "above"
    : resolveSetting("field.label", "position");
}

/**
 * Puts a focusable host into the tab order or takes it out. `tabindex="0"` counts as the kit's, also on a clone, which copies it; any other value is the host's and stays.
 */
export function syncTabStop(host: HTMLElement, inTabOrder: boolean): void {
  if (!inTabOrder) {
    if (host.getAttribute("tabindex") === "0") host.removeAttribute("tabindex");
  } else if (!host.hasAttribute("tabindex")) host.setAttribute("tabindex", "0");
}

/**
 * Makes a host with the button role click on Enter, as the key goes down, and on Space, as it comes up, as a native button does.
 * A key that another listener cancelled, or that was pressed on a control in its shadow root, such as a link's anchor, keeps its own action; an inactive host takes the keys and stays still.
 */
export function clickOnKeys(host: HTMLElement, inactive = () => false): void {
  let spacePressed = false;
  host.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.composedPath()[0] !== host) return;
    if (event.key === "Enter") {
      event.preventDefault();
      if (!inactive()) host.click();
    } else if (event.key === " ") {
      event.preventDefault();
      spacePressed = true;
    }
  });
  host.addEventListener("keyup", (event) => {
    if (event.key !== " " || !spacePressed) return;
    spacePressed = false;
    if (!inactive()) host.click();
  });
  // A press that loses the focus before Space comes up is forgotten, as on a native button.
  host.addEventListener("blur", () => (spacePressed = false));
}

/** A component that renders into shadow DOM and shows its children through slots. */
export abstract class SwellShadowElement extends SwellElement {
  static template = "<slot></slot>";
  static shadowOptions: ShadowRootInit = { mode: "open" };

  constructor() {
    super();
    const definition = this.definition as typeof SwellShadowElement;
    const root = this.attachShadow(definition.shadowOptions);
    const variants = variantSheet(definition.group);
    root.adoptedStyleSheets = [
      hiddenSheet(),
      this.stylesheet(),
      ...(variants ? [variants] : []),
    ];
    root.append(cloneTemplate(definition));
  }
}

/** Adds a sheet to a root once, before the theme's CSS, which comes last. */
function adopt(root: Node, sheet: CSSStyleSheet) {
  if (!(root instanceof Document || root instanceof ShadowRoot)) return;
  const sheets = [...root.adoptedStyleSheets];
  if (sheets.includes(sheet)) return;
  const theme = themeSheet ? sheets.indexOf(themeSheet) : -1;
  sheets.splice(theme < 0 ? sheets.length : theme, 0, sheet);
  root.adoptedStyleSheets = sheets;
}

/** A field component: it renders its own markup into light DOM and styles it from the root that holds it. */
export abstract class SwellFieldElement extends SwellElement {
  /** Whether the element shows the label position as a state. */
  static labelPosition = true;
  #rendered = false;

  override connectedCallback(): void {
    adopt(this.getRootNode(), this.stylesheet());
    if (!this.#rendered) {
      this.#rendered = true;
      this.render();
    }
    super.connectedCallback();
  }

  /**
   * Builds the element's markup; runs once, on the first connect.
   * Children found here are the markup of a deep clone's original, whose native control keeps the user's state, and a text field's `start` and `end` content, which stays.
   */
  protected abstract render(): void;

  protected override extraStates(): string[] {
    if (!(this.definition as typeof SwellFieldElement).labelPosition) return [];
    const position = labelPosition(this);
    return [...(position ? [position] : []), ...fieldStates()];
  }
}

/** The states a field takes from the field settings: `invalid-focus` with `field.invalid.focus` at focus. */
export function fieldStates(): string[] {
  return resolveSetting("field.invalid", "focus") === "focus"
    ? ["invalid-focus"]
    : [];
}
