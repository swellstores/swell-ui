/** CSS naming shared by the runtime and the token tool; this module imports nothing. */

/** The CSS variable of token `name`: `button.color.background` → `--swell-button-color-background`. */
export const cssVar = (name: string): string =>
  `--swell-${name.replaceAll(".", "-")}`;

/** The roles of a variant's palette, such as `color.secondary.background`: it holds the first four and may leave out `shadow`. */
export const VARIANT_ROLES = [
  "background",
  "foreground",
  "border",
  "accent",
  "shadow",
] as const;
export const REQUIRED_VARIANT_ROLES = VARIANT_ROLES.slice(0, 4);

/** The private alias a component reads token `name` through, declared on its element: `--_swell-button-color-background`. */
export const alias = (name: string): string =>
  cssVar(name).replace("--swell-", "--_swell-");

/** A CSS time, such as `250ms` or `0.25s`, in milliseconds. */
export const milliseconds = (time: string): number =>
  parseFloat(time) * (time.trim().endsWith("ms") ? 1 : 1000) || 0;

const GENERIC_FAMILIES = new Set([
  "serif",
  "sans-serif",
  "monospace",
  "cursive",
  "fantasy",
  "system-ui",
]);

/** A font family name as CSS: a generic family or a single identifier as is, any other name quoted. */
export function familyName(name: string): string {
  return GENERIC_FAMILIES.has(name) || /^-?[A-Za-z][A-Za-z0-9-]*$/.test(name)
    ? name
    : JSON.stringify(name);
}
