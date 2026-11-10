import { alias, cssVar } from "./css.ts";
import { ATTRIBUTES, VARIANT_ROLES } from "./tokens.generated.ts";

/** The kit's variants: the palettes `color` lists, such as `secondary`. */
const VARIANTS = ATTRIBUTES.color?.variant ?? [];

const sheets = new Map<string, CSSStyleSheet>();

/** The rules that point the colors of a component's element to the palette of its variant: `variant="secondary"` reads `color.secondary`. */
function variantRules(group: string, variants: readonly string[]): string {
  const roles = VARIANT_ROLES[group] ?? [];
  return variants
    .map(
      (variant) =>
        `:host([variant="${variant}"]) { ${roles
          .map(
            (role) =>
              `${alias(`${group}.color.${role}`)}: var(${cssVar(`color.${variant}.${role}`)});`,
          )
          .join(" ")} }`,
    )
    .join("\n");
}

/** The stylesheet of the variants of a component's elements, or `undefined` for a component that takes none. */
export function variantSheet(group: string | null): CSSStyleSheet | undefined {
  if (!group || !VARIANT_ROLES[group]) return undefined;
  let sheet = sheets.get(group);
  if (!sheet) {
    sheet = new CSSStyleSheet();
    sheet.replaceSync(variantRules(group, VARIANTS));
    sheets.set(group, sheet);
  }
  return sheet;
}

/** Whether an element of `group` takes `variant`. */
export function takesVariant(group: string | null, variant: string): boolean {
  return Boolean(group && VARIANT_ROLES[group] && VARIANTS.includes(variant));
}
