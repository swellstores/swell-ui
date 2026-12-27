import { paints } from "./values.ts";

/** What a theme's CSS may hold, in characters: the time to read it grows faster than its length. */
export const MOST = 65_536;

/** A theme's shape of an element: it stays through every state. The control scale holds the size of its text. */
const SHAPE =
  /^(?:border-(?!image)[a-z-]*(?:width|style|radius)|font-(?!size)[a-z-]+|letter-spacing|text-transform)$/;
/** Its paint, which leaves the look of an error, a success and a chosen box to the kit. */
const PAINT =
  /^(?:background-[a-z-]+|color|text-shadow|text-decoration-(?:line|style|color))$/;
/** Its lines, which leave the focus of a field to the kit too. */
const LINE = /^(?:border-(?!image)[a-z-]*color|box-shadow)$/;

const ATTRIBUTE = String.raw`\[(?:variant|appearance|size|type|shape|placement|disabled)(?:="[a-z0-9-]+")?\]`;
const STATE = String.raw`:(?:hover|active|focus|focus-visible|focus-within|disabled|state\([a-z-]+\))`;
const NOT = String.raw`:not\(${ATTRIBUTE}(?:, ${ATTRIBUTE})*\)`;

/** An element of the kit by its tag, narrowed by its look and its state, and maybe one of its parts: `swell-button:not([variant]):hover`, `swell-tabs::part(tab chosen)`. */
const SELECTOR = new RegExp(
  `^(swell(?:-[a-z]+)+)((?:${ATTRIBUTE}|${STATE}|${NOT})*)(?:(::part\\([a-z]+(?: [a-z]+)*\\))((?:${STATE})*))?$`,
);

/** The states a theme's paint doesn't reach. */
const KEPT = `:where(:not([invalid], [success], [type="danger"], [type="success"], [type="warning"], [variant="destructive"]))`;
/** The fields that show their focus with the border and the shadow of their frame; the rest have an outline, which a theme can't set. */
const FIELDS = /^swell-(?:input|textarea|select|lookup|quantity|file)$/;

/** The parts of the fields that draw them in light DOM, which `::part()` doesn't reach: what draws one, and the state that keeps the kit's paint. */
const LIGHT_PARTS: Record<string, readonly [string, string]> = {
  "swell-checkbox::part(box)": [".swell-checkbox-box", ":checked + *"],
  "swell-switch::part(track)": [".swell-switch-box", ":checked + *"],
  "swell-switch::part(thumb)": [".swell-switch-box::after", ":checked + *"],
  "swell-file::part(frame)": [".swell-file-area", ".swell-file-over *"],
};

/** The shorthands of a border that `var()` can stand in, and each of the others with its longhands. */
const BORDERS = [
  "border",
  "border-top",
  "border-right",
  "border-bottom",
  "border-left",
];
const SHORTHANDS: readonly (readonly [string, RegExp])[] = [
  ["background", /^background-/],
  ["border-color", /^border-[a-z]+-color$/],
  ["border-width", /^border-(?!image)[a-z]+-width$/],
  ["border-style", /^border-[a-z]+-style$/],
  ["border-radius", /^border-[a-z-]+-radius$/],
];

/** The values that a shorthand sets beside the ones its author wrote. */
const RESET =
  /^(?:border-image-[a-z]+:(?:none|stretch|100%|0|1)?|text-decoration-thickness:auto|font-size-adjust:none|line-height:normal)$/;

const LINE_STYLE =
  /^(?:none|hidden|solid|dashed|dotted|double|groove|ridge|inset|outset)$/;

/** Cuts `text` at every `mark` outside its brackets. */
function cut(text: string, mark: RegExp): string[] {
  const parts = [""];
  let depth = 0;
  for (const char of text) {
    if (char === "(") depth++;
    if (char === ")") depth--;
    if (depth === 0 && mark.test(char)) parts.push("");
    else parts.push(`${parts.pop() ?? ""}${char}`);
  }
  return parts.map((part) => part.trim()).filter(Boolean);
}

/** Whether no length in `value` is longer than `most` pixels. One it can't tell the length of counts as longer. */
function within(value: string, most: number): boolean {
  if (/(?:calc|min|max|clamp|env)\(/i.test(value)) return false;
  const lengths = value.matchAll(
    /#[\da-f]+|--[\w-]+|[+-]?(\d+\.?\d*(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?)([a-z]*)/gi,
  );
  return [...lengths].every(([, size, unit]) => {
    if (!size || !unit || /^(?:deg|g?rad|turn)$/i.test(unit)) return true;
    const pixels = { px: 1, em: 16, rem: 16 }[unit.toLowerCase()];
    return pixels !== undefined && Number(size) * pixels <= most;
  });
}

/** A width that thickens a line, and can't lay a border over what's around it. */
const isWidth = (value: string): boolean =>
  /^(?:thin|medium|thick|0|var\(--swell-border-width\))$/.test(value) ||
  (/^[\d.]+px$/.test(value) && within(value, 12));

function fits(name: string, value: string): boolean {
  if (!paints(value)) return false;
  if (!SHAPE.test(name)) {
    if (name.endsWith("-shadow"))
      return within(value, 64) && cut(value, /,/).length <= 6;
    return PAINT.test(name) || LINE.test(name);
  }
  if (name.endsWith("-width")) return cut(value, /\s/).every(isWidth);
  return name !== "letter-spacing" || within(value, 4);
}

/** Splits `border: 3px solid var(--color)`, which has no longhands to read, into its width, style and color. */
function splitBorders(style: CSSStyleDeclaration): void {
  for (const border of BORDERS) {
    const text = style.getPropertyValue(border);
    if (!text.includes("var(") || style.getPropertyPriority(border)) continue;
    const parts = cut(text, /\s/);
    const width = parts.find(isWidth);
    const line = parts.find((part) => LINE_STYLE.test(part));
    const [color, more] = parts.filter(
      (part) => part !== width && part !== line,
    );
    if (!line || more || !CSS.supports("color", color ?? "red")) continue;
    style.setProperty(`${border}-width`, width ?? "medium");
    style.setProperty(`${border}-style`, line);
    style.setProperty(`${border}-color`, color ?? "currentcolor");
  }
}

/** The value of a longhand, or the text of the shorthand that `var()` stands in, with the name to set it by. */
function valueOf(style: CSSStyleDeclaration, name: string): [string, string] {
  const value = style.getPropertyValue(name);
  if (value) return [name, value];
  const [shorthand = name] =
    SHORTHANDS.find(([, longhands]) => longhands.test(name)) ?? [];
  return [shorthand, style.getPropertyValue(shorthand)];
}

function cleanStyle(style: CSSStyleDeclaration): string[] {
  const left = new Set<string>();
  splitBorders(style);
  for (const name of [...style]) {
    const [, value] = valueOf(style, name);
    if (value && fits(name, value) && !style.getPropertyPriority(name))
      continue;
    style.removeProperty(name);
    if (RESET.test(`${name}:${value}`)) continue;
    left.add(
      value
        ? name
        : `${name.split("-")[0] ?? ""} with var() beside one of its own longhands`,
    );
  }
  return [...left];
}

const selectors = (rule: CSSStyleRule): string[] => cut(rule.selectorText, /,/);

/**
 * Takes out of a parsed stylesheet all but what a theme may paint, and returns what it took out.
 * It works on the browser's own rules: text cut out of a stylesheet could join what's left into another rule.
 */
export function cleanTheme(
  sheet: CSSStyleSheet | CSSMediaRule,
  depth = 0,
): string[] {
  // A namespace changes what every selector after it names, and can't be deleted while they stand.
  if (
    sheet instanceof CSSStyleSheet &&
    [...sheet.cssRules].some((rule) => rule instanceof CSSNamespaceRule)
  ) {
    sheet.replaceSync("");
    return ["all of it, for its @namespace"];
  }
  const left: string[] = [];
  let at = 0;
  for (const rule of [...sheet.cssRules]) {
    if (rule instanceof CSSMediaRule && depth < 3) {
      left.push(...cleanTheme(rule, depth + 1));
      at++;
      continue;
    }
    const other =
      rule instanceof CSSStyleRule
        ? selectors(rule).filter((name) => !SELECTOR.test(name))
        : [rule.cssText.split(/[\s{(]/)[0] ?? ""];
    if (!(rule instanceof CSSStyleRule) || other.length) {
      sheet.deleteRule(at);
      left.push(other.join(", "));
      continue;
    }
    if (rule.cssRules.length) left.push(`the rules in ${rule.selectorText}`);
    while (rule.cssRules.length) rule.deleteRule(0);
    left.push(
      ...cleanStyle(rule.style).map(
        (name) => `${name} of ${rule.selectorText}`,
      ),
    );
    if (rule.style.length && paints(rule.style.cssText)) at++;
    else sheet.deleteRule(at);
  }
  return left;
}

/** The selector of the kit's own markup for `name`, for properties that reach through every state (0), not into an error, a success or a chosen box (1), nor into the focus of a field (2). The guards add no weight, so a theme's rules keep their order among themselves; `:not([_])` puts them over the appearances of a field. */
function aim(name: string, reach: 0 | 1 | 2): string {
  const [, tag = "", looks = "", part = "", states = ""] =
    SELECTOR.exec(name) ?? [];
  const focus =
    reach < 2
      ? ""
      : FIELDS.test(tag)
        ? ":where(:not(:focus-within, :state(open)))"
        : ":where(:not(:focus-visible))";
  const element = `${tag}:not([_])${looks}${reach ? KEPT : ""}${focus}`;
  const light = LIGHT_PARTS[tag + part];
  if (light) {
    const [[box, after = ""], state] = [light[0].split(/(?=::)/), light[1]];
    const free = reach ? `:where(:not(${state}))` : "";
    return `${element} ${box ?? ""}${free}${states}${after}`;
  }
  const aimed = `${element}${part}${states}`;
  // An open dialog holds the messages of a toast in its own root.
  return tag === "swell-toast" && !looks && part
    ? `${aimed}, .swell-toast-box:not([_])${part}${states}`
    : aimed;
}

/** Points a cleaned theme at the kit's markup, a rule for each reach of its properties. */
export function aimTheme(sheet: CSSStyleSheet | CSSMediaRule): void {
  for (let at = sheet.cssRules.length - 1; at >= 0; at--) {
    const rule = sheet.cssRules[at];
    if (rule instanceof CSSMediaRule) aimTheme(rule);
    if (!(rule instanceof CSSStyleRule)) continue;
    const names = selectors(rule);
    const values = [...rule.style].map((name) => valueOf(rule.style, name));
    // Without its line, an invalid field wouldn't show the color of an error.
    const bare = values.some(
      ([name, value]) =>
        /-(?:width|style)$/.test(name) &&
        /^(?:none|hidden|0(?:px)?)$/.test(value),
    );
    const reachOf = (name: string) => {
      if (LINE.test(name)) return 2;
      if (bare && /-(?:width|style)$/.test(name)) return 1;
      return SHAPE.test(name) ? 0 : 1;
    };
    sheet.deleteRule(at);
    for (const reach of [0, 1, 2] as const) {
      const own = values.filter(([name]) => reachOf(name) === reach);
      if (!own.length) continue;
      const selector = names.map((name) => aim(name, reach)).join(", ");
      sheet.insertRule(`${selector} {}`, at);
      const { style } = sheet.cssRules[at] as CSSStyleRule;
      for (const [name, value] of own) style.setProperty(name, value);
    }
  }
}

/** The text of a stylesheet's rules. */
export const textOf = (sheet: CSSStyleSheet): string =>
  [...sheet.cssRules].map((rule) => rule.cssText).join("\n");
