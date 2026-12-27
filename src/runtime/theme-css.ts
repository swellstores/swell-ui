import { paints } from "./values.ts";

/** What a theme may set: the paint and the type of an element, not its place, or whether it shows. The control scale holds the size of its text. */
const PAINT =
  /^(?:background|border|font(?!-size$)|text-decoration)-|^(?:color|box-shadow|letter-spacing|text-shadow|text-transform)$/;

const ATTRIBUTE = String.raw`\[(?:variant|appearance|size|type|shape|placement|disabled)(?:="[a-z-]+")?\]`;
const STATE = String.raw`:(?:hover|active|focus|focus-visible|focus-within|disabled|state\([a-z-]+\))`;
const NOT = String.raw`:not\(${ATTRIBUTE}(?:, ${ATTRIBUTE})*\)`;

/** An element of the kit by its tag, narrowed by its look and its state, and maybe one of its parts: `swell-button:not([variant]):hover`, `swell-tabs::part(tab chosen)`. */
const SELECTOR = new RegExp(
  `^(swell(?:-[a-z]+)+)((?:${ATTRIBUTE}|${STATE}|${NOT})*)(?:(::part\\([a-z]+(?: [a-z]+)*\\))((?:${STATE})*))?$`,
);

/** The parts of the fields that draw them in light DOM, which `::part()` doesn't reach. */
const LIGHT_PARTS: Record<string, string> = {
  "swell-checkbox::part(box)": " .swell-checkbox-box",
  "swell-switch::part(track)": " .swell-switch-box",
  "swell-switch::part(thumb)": " .swell-switch-box::after",
  "swell-file::part(frame)": " .swell-file-area",
};

/** What an error and a success look like stays the kit's. The weight it adds puts a theme over a field's appearance. */
const KEPT = ":not([invalid], [success])";

const selectors = (rule: CSSStyleRule): string[] =>
  (rule.selectorText.match(/(?:[^,(]|\((?:[^()]|\([^()]*\))*\))+/g) ?? []).map(
    (selector) => selector.trim(),
  );

/**
 * Takes out of a parsed stylesheet all but what a theme may paint, and returns what it took out.
 * It works on the browser's own rules: text cut out of a stylesheet could join what's left into another rule.
 */
export function cleanTheme(sheet: CSSStyleSheet | CSSMediaRule): string[] {
  // It changes what every selector after it names, and can't be deleted while they stand.
  if (
    sheet instanceof CSSStyleSheet &&
    [...sheet.cssRules].some((rule) => rule instanceof CSSNamespaceRule)
  ) {
    sheet.replaceSync("");
    return ["all of it, for its @namespace"];
  }
  const left: string[] = [];
  const drop = (at: number, name: string) => {
    sheet.deleteRule(at);
    left.unshift(name);
  };
  for (let at = sheet.cssRules.length - 1; at >= 0; at--) {
    const rule = sheet.cssRules[at];
    if (rule instanceof CSSMediaRule) {
      left.unshift(...cleanTheme(rule));
      continue;
    }
    if (!(rule instanceof CSSStyleRule)) {
      drop(at, (rule?.cssText ?? "").split(/[\s{(]/)[0] ?? "");
      continue;
    }
    const other = selectors(rule).filter((name) => !SELECTOR.test(name));
    if (other.length) {
      drop(at, other.join(", "));
      continue;
    }
    while (rule.cssRules.length) rule.deleteRule(0);
    const { style } = rule;
    for (const name of [...style])
      if (
        !PAINT.test(name) ||
        !paints(style.getPropertyValue(name)) ||
        style.getPropertyPriority(name)
      ) {
        style.removeProperty(name);
        left.unshift(`${name} of ${rule.selectorText}`);
      }
    if (!style.length) sheet.deleteRule(at);
    // A shorthand with var() has no longhands to read, only its text.
    else if (!paints(style.cssText)) drop(at, rule.selectorText);
  }
  return left;
}

/** Points a cleaned theme at the kit's markup, and away from the states that stay the kit's. */
export function aimTheme(sheet: CSSStyleSheet | CSSMediaRule): void {
  for (const rule of sheet.cssRules) {
    if (rule instanceof CSSMediaRule) aimTheme(rule);
    if (!(rule instanceof CSSStyleRule)) continue;
    rule.selectorText = selectors(rule)
      .map((name) =>
        name.replace(
          SELECTOR,
          (_, tag: string, looks: string, part = "", states = "") =>
            `${tag}${looks}${KEPT}${LIGHT_PARTS[tag + part] ?? part}${states}`,
        ),
      )
      .join(", ");
  }
}

/** The text of a stylesheet's rules. */
export const textOf = (sheet: CSSStyleSheet): string =>
  [...sheet.cssRules].map((rule) => rule.cssText).join("\n");
