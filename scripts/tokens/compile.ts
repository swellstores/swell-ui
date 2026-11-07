import {
  referenceOf,
  type Contract,
  type Theme,
  type Token,
} from "./contract.ts";

export const cssVar = (name: string) => `--swell-${name.replaceAll(".", "-")}`;

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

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

function hexWithAlpha(value: Json): string {
  const hex = String(value.hex);
  const alpha = typeof value.alpha === "number" ? value.alpha : 1;
  if (alpha >= 1) return hex;
  return (
    hex +
    Math.round(alpha * 255)
      .toString(16)
      .padStart(2, "0")
  );
}

function measure(value: unknown): string {
  if (isObject(value)) return `${String(value.value)}${String(value.unit)}`;
  return String(value);
}

/** The CSS text of a concrete value. */
export function cssValue(token: Token, value: unknown): string {
  switch (token.type) {
    case "color":
      return isObject(value) ? hexWithAlpha(value) : String(value);
    case "dimension":
    case "duration":
      return measure(value);
    case "fontFamily":
      return Array.isArray(value)
        ? value.map((name) => familyName(String(name))).join(", ")
        : String(value);
    case "number":
      return token.unit ? `${String(value)}${token.unit}` : String(value);
    case "cubicBezier":
      return Array.isArray(value)
        ? `cubic-bezier(${value.join(", ")})`
        : String(value);
    default:
      return String(value);
  }
}

function themed(token: Token, theme: Theme): unknown {
  return theme === "dark" && token.dark !== undefined
    ? token.dark
    : token.value;
}

/** The default of a token as CSS, with references as `var()` and a dark value as `light-dark()`. */
function defaultExpression(
  contract: Contract,
  token: Token,
  follow: (name: string) => string,
): string {
  if (token.mix) {
    const percent = `${+(token.mix.amount * 100).toFixed(4)}%`;
    return `color-mix(in srgb, ${follow(token.mix.of)} ${percent}, ${follow(token.mix.into)})`;
  }
  const expression = (theme: Theme) => {
    const value = themed(token, theme);
    const target = referenceOf(value);
    return target ? follow(target) : cssValue(token, value);
  };
  const light = expression("light");
  if (token.dark === undefined) return light;
  const dark = expression("dark");
  return light === dark || token.type !== "color"
    ? light
    : `light-dark(${light}, ${dark})`;
}

function tokenOf(contract: Contract, name: string): Token {
  const token = contract.tokens.get(name);
  if (!token) throw new Error(`unknown token ${name}`);
  return token;
}

/** The fallback chain of a component token, ending at the first global variable. */
export function chain(contract: Contract, name: string): string {
  const token = tokenOf(contract, name);
  if (token.layer === "global") return `var(${cssVar(name)})`;
  return `var(${cssVar(name)}, ${defaultExpression(contract, token, (target) => chain(contract, target))})`;
}

/** The stylesheet that defines every global token on the page root. */
export function defaultsCss(contract: Contract): string {
  const declarations = [...contract.tokens.values()]
    .filter((token) => token.layer === "global")
    .map((token) => {
      const value = defaultExpression(
        contract,
        token,
        (target) => `var(${cssVar(target)})`,
      );
      return `  ${cssVar(token.name)}: ${value};`;
    });
  return `:root {\n${declarations.join("\n")}\n}\n`;
}
