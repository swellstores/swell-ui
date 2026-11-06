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

/** Whether `value` fits a token of `name`. */
export function isTokenValue(name: string, value: unknown): boolean {
  const token = TOKENS[name];
  if (!token) return false;
  switch (token.type) {
    case "color":
      return typeof value === "string" || isPair(value);
    case "fontFamily":
      return (
        typeof value === "string" ||
        (Array.isArray(value) &&
          value.every((item) => typeof item === "string"))
      );
    case "fontWeight":
      return typeof value === "number" || typeof value === "string";
    case "number":
      return typeof value === "number";
    default:
      return typeof value === "string";
  }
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
