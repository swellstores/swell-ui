import { hostVariants, onChange } from "./config.ts";
import { alias, cssVar } from "./css.ts";
import {
  ATTRIBUTES,
  VARIANT_COLORS,
  VARIANT_OWN_COLORS,
} from "./tokens.generated.ts";

/** The kit's variants: the palettes `color` lists, such as `secondary`. */
const VARIANTS = ATTRIBUTES.color?.variant ?? [];

const sheets = new Map<string, CSSStyleSheet>();

/** The host's own variants as of the last configuration. */
let hosts = hostVariants();

// A configuration that adds or removes a variant rewrites the rules of every component; the elements update their states after it.
onChange(() => {
  const next = hostVariants();
  if (next.join() === hosts.join()) return;
  hosts = next;
  for (const [group, sheet] of sheets)
    sheet.replaceSync(variantRules(group, [...VARIANTS, ...hosts]));
});

/** The declaration that points one color of an element of `variant` to its palette: a role, such as `background`, or a state's role, such as `hover.background`. */
function variantColor(
  group: string,
  variant: string,
  key: string,
  own: string,
): string {
  const [state, role] = key.includes(".") ? key.split(".") : [null, key];
  const rest = `var(${cssVar(`color.${variant}.${role}`)}, ${role === "shadow" ? "transparent" : own})`;
  // Under the pointer the component's own color for the variant there, which defaults to the palette's hover color;
  // else the palette's hover color, else its color at rest
  if (state) {
    const ownUnder = VARIANT_OWN_COLORS[group]?.[variant]?.[key];
    return `${alias(`${group}.${state}.color.${role}`)}: ${ownUnder ?? `var(${cssVar(`color.${variant}.${state}.${role}`)}, ${rest})`};`;
  }
  // At rest the component's own color for the variant, which defaults to the palette's
  const ownForVariant = VARIANT_OWN_COLORS[group]?.[variant]?.[role];
  return `${alias(`${group}.color.${role}`)}: ${ownForVariant ?? rest};`;
}

/**
 * The rules that point the colors of a component's element to the palette of its variant: `variant="secondary"` reads `color.secondary`.
 * Where the palette is missing, such as outside the area that adds a host's variant, the element keeps its own colors and casts no variant's shadow.
 */
function variantRules(group: string, variants: readonly string[]): string {
  const colors = Object.entries(VARIANT_COLORS[group] ?? {});
  return variants
    .map(
      (variant) =>
        `:host([variant="${variant}"]) { ${colors
          .map(([key, own]) => variantColor(group, variant, key, own))
          .join(" ")} }`,
    )
    .join("\n");
}

/** The stylesheet of the variants of a component's elements, or `undefined` for a component that takes none. */
export function variantSheet(group: string | null): CSSStyleSheet | undefined {
  if (!group || !VARIANT_COLORS[group]) return undefined;
  let sheet = sheets.get(group);
  if (!sheet) {
    sheet = new CSSStyleSheet();
    sheet.replaceSync(variantRules(group, [...VARIANTS, ...hosts]));
    sheets.set(group, sheet);
  }
  return sheet;
}

/** Whether an element of `group` takes `variant`. */
export function takesVariant(group: string | null, variant: string): boolean {
  return Boolean(
    group &&
    VARIANT_COLORS[group] &&
    (VARIANTS.includes(variant) || hosts.includes(variant)),
  );
}
