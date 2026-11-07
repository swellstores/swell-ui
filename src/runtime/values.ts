import { TOKENS } from "./tokens.generated.ts";

const GENERIC_FAMILIES = new Set([
  "serif",
  "sans-serif",
  "monospace",
  "cursive",
  "fantasy",
  "system-ui",
]);

function familyName(name: string): string {
  return GENERIC_FAMILIES.has(name) || /^-?[A-Za-z][A-Za-z0-9-]*$/.test(name)
    ? name
    : JSON.stringify(name);
}

const isPair = (value: unknown): value is { light: string; dark: string } =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as { light?: unknown }).light === "string" &&
  typeof (value as { dark?: unknown }).dark === "string";

/** Characters that would end the declaration, open or close a rule, or comment out the rest. */
const UNSAFE = /[;{}!]|\/\*|\*\//;

const safe = (value: string) => !UNSAFE.test(value);

/** Whether `value` fits a token of `name` and stays inside its own declaration. */
export function isTokenValue(name: string, value: unknown): boolean {
  const token = TOKENS[name];
  if (!token) return false;
  switch (token.type) {
    case "color":
      return typeof value === "string"
        ? safe(value)
        : isPair(value) && safe(value.light) && safe(value.dark);
    case "fontFamily":
      return typeof value === "string"
        ? safe(value)
        : Array.isArray(value) &&
            value.every((item) => typeof item === "string" && safe(item));
    case "number":
      return typeof value === "number";
    case "fontWeight":
      return (
        typeof value === "number" || (typeof value === "string" && safe(value))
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
  const token = TOKENS[name];
  if (token?.type === "color" && isPair(value))
    return `light-dark(${value.light}, ${value.dark})`;
  if (token?.type === "fontFamily" && Array.isArray(value)) {
    return value.map((item) => familyName(String(item))).join(", ");
  }
  if (token?.type === "number" && token.unit)
    return `${String(value)}${token.unit}`;
  return String(value);
}
