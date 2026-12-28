import { familyName, REQUIRED_VARIANT_ROLES, VARIANT_ROLES } from "./css.ts";
import { TOKENS } from "./tokens.generated.ts";

const isPair = (value: unknown): value is { light: string; dark: string } =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as { light?: unknown }).light === "string" &&
  typeof (value as { dark?: unknown }).dark === "string";

/** Characters that would end the declaration, open or close a rule, or comment out the rest. */
const UNSAFE = /[;{}!\\]|\/\*|\*\//;

/** The functions of a color, a gradient, a curve and their numbers. No other one: `url()` and `image-set()` load an address. */
const FUNCTIONS = new Set(
  `rgb rgba hsl hsla hwb lab lch oklab oklch color color-mix light-dark contrast-color
  linear-gradient radial-gradient conic-gradient repeating-linear-gradient repeating-radial-gradient repeating-conic-gradient
  calc min max clamp round var env cubic-bezier linear steps`.split(/\s+/),
);

const withoutStrings = (value: string) =>
  value.replace(/"[^"\n\r\f]*"|'[^'\n\r\f]*'/g, "");

/** Whether `value` calls only those. An escape could spell the name of any other, and a quote in a comment hide it. */
const paints = (value: string): boolean =>
  !/\\|\/\*/.test(value) &&
  [...withoutStrings(value).matchAll(/([\w-]+)\(/g)].every(([, name]) =>
    FUNCTIONS.has((name as string).toLowerCase()),
  );

/** How deep the brackets of a value may stand in each other: Chrome's time to read a `color-mix()` in another doubles with each. */
const DEEPEST = 8;

/** Whether every quote and bracket of `value` is closed, as an open one takes in the rest of the sheet, and none too deep. */
function isClosed(value: string): boolean {
  const open: string[] = [];
  for (const mark of withoutStrings(value).match(/["'()[\]]/g) ?? []) {
    if (mark === "(") open.push(")");
    else if (mark === "[") open.push("]");
    else if (mark !== open.pop()) return false;
    if (open.length > DEEPEST) return false;
  }
  return open.length === 0;
}

/** What one value may hold, in characters: gradients without end could write words or stop the page. */
const MOST = 1000;

/** Whether `value` stays inside its own declaration and loads nothing. */
export const safe = (value: string): boolean =>
  value.length <= MOST &&
  !UNSAFE.test(value) &&
  isClosed(value) &&
  paints(value);

/** Cuts `text` at every `mark` outside its brackets. */
export function cut(text: string, mark: RegExp): string[] {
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

/** Whether the browser takes `value` for `property`. A document that can't say, such as jsdom, takes any. */
export const supports = (property: string, value: string): boolean =>
  (globalThis.CSS as Partial<typeof CSS> | undefined)?.supports?.(
    property,
    value,
  ) ?? true;

/** What a color starts with: a hash, a name or a function of one. `inherit` and its like are none: they take over what stands around. */
const COLOR =
  /^(?:#[\da-f]+$|(?!(?:inherit|initial|unset|revert)$)[a-z]+$|(?:rgba?|hsla?|hwb|(?:ok)?(?:lab|lch)|color(?:-mix)?|light-dark|contrast-color)\()/i;
/** A variable, with a value in its place or none. One of the kit's own that isn't a color could hold a length. */
const VARIABLE =
  /^var\(\s*--(?!swell-(?!dashboard-|[\w-]*color))[\w-]+\s*(?:,(.*))?\)$/is;

/** Whether `value` is one color. The browser takes anything with `var()` or `env()` for one, also `env(x, 900px red)`, which is a length and a color in a shadow. */
export function isColor(value: string): boolean {
  const color = value.trim();
  if (!safe(color) || !supports("color", color)) return false;
  if (cut(color.replaceAll(")", ") "), /\s/).length > 1) return false;
  const [variable, instead] = VARIABLE.exec(color) ?? [];
  return variable
    ? instead === undefined || isColor(instead)
    : COLOR.test(color);
}

/** Fonts of pictures, which would write an error or a price in signs. */
const PICTURES =
  /dings\b|dingbats|ornament|last ?resort|barcode|\b(?:icons?|symbols|blank)\b/i;
/** Whether the fonts of `value` hold letters. */
export const hasLetters = (value: string): boolean => !PICTURES.test(value);

/** The tokens of a host's own variant, a palette of `color`, such as `color.promo.accent` and, under the pointer, `color.promo.hover.accent`. */
const HOST_VARIANT_TOKEN = new RegExp(
  `^color\\.[a-z][a-z0-9-]*\\.(${VARIANT_ROLES.join("|")}|hover\\.(${REQUIRED_VARIANT_ROLES.join("|")}))$`,
);

/** The token of `name`: the kit's, or a color of a host's variant. */
const tokenOf = (
  name: string,
): { readonly type: string; readonly unit?: string } | undefined =>
  TOKENS[name] ??
  (HOST_VARIANT_TOKEN.test(name) ? { type: "color" } : undefined);

/** Whether `value` fits a token of `name` and stays inside its own declaration. */
export function isTokenValue(name: string, value: unknown): boolean {
  const token = tokenOf(name);
  if (!token) return false;
  switch (token.type) {
    case "color":
      return typeof value === "string"
        ? isColor(value)
        : isPair(value) && isColor(value.light) && isColor(value.dark);
    case "fontFamily":
      return (Array.isArray(value) ? (value as unknown[]) : [value]).every(
        (item) => typeof item === "string" && safe(item) && hasLetters(item),
      );
    case "number":
      return typeof value === "number";
    case "fontWeight":
      return (
        typeof value === "number" || (typeof value === "string" && safe(value))
      );
    // One layer of geometry: a component adds the color from its color token, so a color, `none` or a second layer would void the whole declaration.
    case "shadow":
      return (
        typeof value === "string" &&
        safe(value) &&
        !value.includes(",") &&
        !/\binset\b/.test(value) &&
        supports("box-shadow", `${value} red`)
      );
    default:
      return typeof value === "string" && safe(value);
  }
}

/** A copy of an accepted value with its data only: a color pair keeps `light` and `dark`. */
export function plain(value: unknown): unknown {
  if (isPair(value)) return { light: value.light, dark: value.dark };
  return Array.isArray(value) ? (value as unknown[]).slice() : value;
}

/** The CSS text of a configured value of token `name`. */
export function toCss(name: string, value: unknown): string {
  const token = tokenOf(name);
  if (token?.type === "color" && isPair(value))
    return `light-dark(${value.light}, ${value.dark})`;
  if (token?.type === "fontFamily" && Array.isArray(value)) {
    return value.map((item) => familyName(String(item))).join(", ");
  }
  if (token?.type === "number" && token.unit)
    return `${String(value)}${token.unit}`;
  // A bare zero is no length or time inside calc(), so it takes its unit.
  if (
    (token?.type === "dimension" || token?.type === "duration") &&
    /^\s*[+-]?0*\.?0+\s*$/.test(String(value))
  )
    return token.type === "dimension" ? "0px" : "0ms";
  return String(value);
}
