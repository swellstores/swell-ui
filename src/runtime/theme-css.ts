import {
  fits,
  isKnown,
  isLine,
  type Reach,
  reachOf,
  widthOf,
} from "./theme-values.ts";
import { cut, safe, supports } from "./values.ts";

/** What a theme's CSS may hold, in characters: the time to read it grows faster than its length. */
export const MOST = 65_536;
/** How deep its brackets may stand in each other, those of `@media` and a rule with them: Chrome's time to read a `color-mix()` in another doubles with each. */
export const DEEPEST = 10;
/** What one selector or declaration may hold, in characters: WebKit ends the page over a selector with thousands of steps, and takes a minute for thousands of grid areas. */
export const LONGEST = 2000;
/** What a string may hold, in characters: more is the data of an address. */
const MOST_OF_STRING = 200;
/** What one selector and one list of selectors may hold: WebKit throws at a selector without end. */
const MOST_OF_SELECTOR = 200;
const MOST_SELECTORS = 100;
/** The longhands of one rule: `all` has some four hundred, and WebKit takes its time for each. */
const MOST_OF_RULE = 150;

const REACHES: readonly Reach[] = ["size", "paint", "line"];

/** The elements a theme paints: all of the kit but `swell-ui`, which draws nothing and would pass its type and color on to the host's own words, as a `swell-` element of the host would. */
export const TAGS =
  "badge bar-chart bar-list board button calendar card checkbox chip dialog disclosure divider donut-chart empty file input line-chart link lookup lookup-list lookup-option menu menu-item popover quantity radio radio-option select select-option skeleton stat stats status switch tab table tabs text textarea thumbnail toast";

const ATTRIBUTE = String.raw`\[(?:variant|appearance|size|type|shape|placement|disabled)(?:="[a-z0-9-]+")?\]`;
const STATE = String.raw`:(?:hover|active|focus|focus-visible|focus-within|disabled|state\([a-z-]+\))`;
const NOT = String.raw`:not\(${ATTRIBUTE}(?:, ${ATTRIBUTE})*\)`;

/** An element of the kit by its tag, narrowed by its look and its state, and maybe one of its parts: `swell-button:not([variant]):hover`, `swell-tabs::part(tab chosen)`. */
const SELECTOR = new RegExp(
  `^(swell-(?:${TAGS.replaceAll(" ", "|")}))((?:${ATTRIBUTE}|${STATE}|${NOT})*)(?:(::part\\([a-z]+(?: [a-z]+)*\\))((?:${STATE})*))?$`,
);

/** The states a theme's paint doesn't reach. */
const KEPT = `[success], [type="danger"], [type="success"], [type="warning"], [variant="destructive"]`;
/** The same in a selector of a theme, which never applies its paint. */
const NEVER =
  /\[(?:type="(?:danger|success|warning)"|variant="destructive")\](?![^(]*\))/;
/** The fields that show their focus, and what's wrong with them, in the border and the shadow of their frame; the rest have an outline, which a theme can't set. */
const FIELDS = /^swell-(?:input|textarea|select|lookup)$/;
/** The segments of a track that aren't asked for as the chosen one, whose marker lies under them. */
const SEGMENTS =
  /^swell-(?:radio-option(?!.*:state\(checked\))|tabs.*::part\((?!.*\bchosen\b))/;
/** The parts of a switch, where a line on one side could draw the thumb at the other end. */
const SWITCH = /^swell-switch\b.*::/;
/** The states a press can go through, all but the ones of a look or a choice: a list that's open closes under it. */
const PRESSED =
  /:(?:hover|active|focus)|:state\((?!(?:outline|filled|plain|underline|segmented|steps|menu|button|vertical|card|quiet|checked|selected|disabled)\))/;

/** The parts of the fields that draw them in light DOM, which `::part()` doesn't reach: what draws one, and the state that keeps the kit's paint. */
const LIGHT_PARTS: Record<string, readonly [string, string]> = {
  "swell-checkbox::part(box)": [".swell-checkbox-box", ":checked + *"],
  "swell-switch::part(track)": [".swell-switch-box", ":checked + *"],
  "swell-switch::part(thumb)": [".swell-switch-box::after", ":checked + *"],
  "swell-file::part(frame)": [".swell-file-area", ".swell-file-over *"],
};

/** The shorthands that `var()` can stand in, each with its longhands. */
const SHORTHANDS: readonly (readonly [string, RegExp])[] = [
  ["background", /^background-/],
  ["border-radius", /^border-[a-z-]+-radius$/],
  ["text-decoration", /^text-decoration-/],
];
const SIDES = ["border-top", "border-right", "border-bottom", "border-left"];

/** The values that a shorthand sets beside the ones its author wrote. */
const RESET =
  /^(?:border-image-[a-z]+:(?:none|stretch|100%|0|1)?|text-decoration-thickness:(?:auto|initial)|font-(?:stretch|width|language|size-adjust|kerning|variant|optical|feature|variation|palette)[a-z-]*:(?:none|normal|auto|100%)?|line-height:(?:normal)?)$/;

/** Writes the borders that `var()` stands in side by side, as they have no longhands to read, and a side without a line as one without a color: the kit's own line then still shows an error or a focus there, and nothing moves with it. */
function splitBorders(style: CSSStyleDeclaration): void {
  for (const border of ["border", ...SIDES]) {
    const text = style.getPropertyValue(border);
    if (!text.includes("var(") || style.getPropertyPriority(border)) continue;
    const parts = cut(text, /\s/);
    const width = parts.find((part) => widthOf(part) !== undefined);
    const line = parts.find(isLine);
    const [color = "currentcolor", more] = parts.filter(
      (part) => part !== width && part !== line,
    );
    if (!line || more || !supports("color", color)) continue;
    for (const side of border === "border" ? SIDES : [border]) {
      style.setProperty(`${side}-width`, width ?? "medium");
      style.setProperty(`${side}-style`, line);
      style.setProperty(`${side}-color`, color);
    }
  }
  for (const part of ["color", "width", "style"]) {
    const value = style.getPropertyValue(`border-${part}`);
    if (!value.includes("var(") || cut(value, /\s/).length > 1) continue;
    if (style.getPropertyPriority(`border-${part}`)) continue;
    for (const side of SIDES) style.setProperty(`${side}-${part}`, value);
  }
  for (const name of [...style]) {
    const [, side] =
      /^(border-(?!image)[a-z-]+)-(?:width|style)$/.exec(name) ?? [];
    if (!side || style.getPropertyPriority(name)) continue;
    const value = style.getPropertyValue(name);
    if (!/^(?:none|hidden)$/.test(value) && (widthOf(value) ?? 1) >= 0.5)
      continue;
    style.setProperty(`${side}-color`, "transparent");
    style.removeProperty(`${side}-width`);
    style.removeProperty(`${side}-style`);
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

/** Whether a selector is of a state that keeps all of what it says of `reach`. */
function isKept(name: string, reach: Reach): boolean {
  if (reach === "size") return PRESSED.test(name);
  return (
    NEVER.test(name) ||
    (reach === "line" && /:focus-(?:visible|within)/.test(name))
  );
}

/** Whether a line goes all around alike. */
const isAround = (
  style: CSSStyleDeclaration,
  name: string,
  value: string,
): boolean =>
  SIDES.every(
    (side) =>
      style.getPropertyValue(name.replace(/^border-.*-/, `${side}-`)) === value,
  );

/** Names the shorthand of several parts that are left out for the same reason. */
function shorten(left: readonly (readonly [name: string, why: string])[]) {
  const groups = new Map<string, string[]>();
  for (const [name, why] of left) {
    const short = name
      .replace(/^border-(?:top|right|bottom|left)-(?=[a-z]+$)/, "border-")
      .replace(/^border-.*radius$/, "border-radius")
      .replace(/^(background|font|text-decoration)-.*/, "$1");
    groups.set(short + why, [...(groups.get(short + why) ?? []), name + why]);
  }
  return [...groups].map(([short, [first = "", more]]) =>
    more ? short : first,
  );
}

/** What stands in the text of a style that a theme may not set, with its value. */
const strays = (style: CSSStyleDeclaration): [string, string][] =>
  cut(style.cssText, /;/)
    .map((line): [string, string] => {
      const end = line.indexOf(":");
      return [line.slice(0, end).trim(), line.slice(end + 1).trim()];
    })
    .filter(([name]) => !isKnown(name));

function cleanStyle(style: CSSStyleDeclaration, names: string[]): string[] {
  if (style.length > MOST_OF_RULE) {
    style.cssText = "";
    return [`all, more than ${String(MOST_OF_RULE)} properties,`];
  }
  const left: [string, string][] = [];
  const kept = new Set(
    REACHES.filter((reach) => names.every((name) => isKept(name, reach))),
  );
  const isSwitch = names.some((name) => SWITCH.test(name));
  splitBorders(style);
  for (const name of [...style]) {
    const [own, value] = valueOf(style, name);
    const reach = reachOf(own);
    if (
      value &&
      !kept.has(reach) &&
      fits(own, value, names) &&
      (!isSwitch ||
        !/^border-.*(?:width|style|color)$/.test(own) ||
        isAround(style, own, value)) &&
      !style.getPropertyPriority(name)
    )
      continue;
    style.removeProperty(name);
    if (RESET.test(`${name}:${value}`)) continue;
    if (!value)
      left.push([
        /^(?:text-decoration|[a-z]+)/.exec(name)?.[0] ?? name,
        " with var(), whose parts take a rule each,",
      ]);
    else if (!kept.has(reach)) left.push([name, ""]);
    else
      left.push([
        name,
        reach === "size"
          ? ", which would move it from under a press,"
          : ", which stays the kit's,",
      ]);
  }
  // WebKit prints what it doesn't list: `-webkit-line-clamp` with `var()`.
  for (const [name, value] of strays(style)) {
    style.removeProperty(name);
    if (!RESET.test(`${name}:${value}`)) left.push([name, ""]);
  }
  if (strays(style).some(([, value]) => value)) style.cssText = "";
  // A part of a background that doesn't fit takes the picture with it, which would fill the element without its size. Without the picture, the rest would take the kit's ground away.
  if (left.some(([name]) => /^background-(?!color)/.test(name)))
    for (const name of [...style])
      if (
        /^background-(?!color)/.test(name) ||
        /^background-color:(?:initial|transparent|rgba\(0, 0, 0, 0\))$/.test(
          `${name}:${style.getPropertyValue(name)}`,
        )
      )
        style.removeProperty(name);
  return shorten(left);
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
    if (
      rule instanceof CSSMediaRule &&
      depth < 3 &&
      safe(rule.media.mediaText)
    ) {
      left.push(...cleanTheme(rule, depth + 1));
      at++;
      continue;
    }
    if (!(rule instanceof CSSStyleRule)) {
      sheet.deleteRule(at);
      left.push(rule.cssText.split(/[\s{(]/)[0] ?? "");
      continue;
    }
    const all = selectors(rule);
    const names = all
      .filter((name) => name.length <= MOST_OF_SELECTOR && SELECTOR.test(name))
      .slice(0, MOST_SELECTORS);
    if (names.length < all.length)
      left.push(
        ...all
          .filter((name) => !names.includes(name))
          .map((name) => name.slice(0, MOST_OF_SELECTOR)),
      );
    if (!names.length) {
      sheet.deleteRule(at);
      continue;
    }
    if (names.length < all.length) rule.selectorText = names.join(", ");
    if (rule.cssRules.length) left.push(`the rules in ${rule.selectorText}`);
    while (rule.cssRules.length) rule.deleteRule(0);
    left.push(
      ...cleanStyle(rule.style, names).map(
        (name) => `${name} of ${rule.selectorText.slice(0, MOST_OF_SELECTOR)}`,
      ),
    );
    if (rule.style.length) at++;
    else sheet.deleteRule(at);
  }
  return left;
}

/** The selector that says an element, or its `part`, hasn't the focus to show: a field shows it from the mouse too, its list never, and what holds a control of its own has it inside. */
function unfocused(tag: string, part: string): [element: string, part: string] {
  if (FIELDS.test(tag) && part !== "::part(list)")
    return [":where(:not(:focus-within, :state(open)))", ""];
  if (/^swell-(?:checkbox|switch|file)$/.test(tag))
    return [":where(:not(:focus-visible, :has(:focus-visible)))", ""];
  return [
    ":where(:not(:focus-visible, :state(focused), :is([href], swell-chip):focus-within))",
    part && ":where(:not(:focus-visible))",
  ];
}

/** The selector of the kit's own markup for `name` and a property that reaches as far. The guards add no weight, so a theme's rules keep their order among themselves; `:not([_])` puts them over the appearances of a field. */
function aim(name: string, reach: Reach): string {
  const [, tag = "", looks = "", part = "", states = ""] =
    SELECTOR.exec(name) ?? [];
  // What's typed stays on the ground it was painted for: only the line and the shadow of a frame say what's wrong.
  const isFrame = part === "::part(frame)" && reach === "paint";
  const isPaint = reach === "paint" || reach === "line";
  const kept = isPaint
    ? `:where(:not(${isFrame ? "" : "[invalid], "}${SEGMENTS.test(name) ? ":state(segmented), " : ""}${KEPT}))`
    : "";
  const [focus, inside] = reach === "line" ? unfocused(tag, part) : ["", ""];
  const element = `${tag}:not([_])${looks}${kept}${focus}`;
  const light = LIGHT_PARTS[tag + part];
  if (light) {
    const [[box, after = ""], state] = [light[0].split(/(?=::)/), light[1]];
    const free = isPaint ? `:where(:not(${state}))` : "";
    return `${element} ${box ?? ""}:not([_]):not([_])${free}${states}${after}`;
  }
  // The type of a message is its own, not the toast's.
  const own =
    tag === "swell-toast" && isPaint
      ? part.replace("(message", "(message plain")
      : part;
  const aimed = `${element}${own}${inside}${states}`;
  // An open dialog holds the messages of a toast in its own root.
  return tag === "swell-toast" && !looks && part
    ? `${aimed}, .swell-toast-box:not([_])${own}${inside}${states}`
    : aimed;
}

/** Points a cleaned theme at the kit's markup, a rule for each reach of its properties. */
export function aimTheme(sheet: CSSStyleSheet | CSSMediaRule): void {
  for (let at = sheet.cssRules.length - 1; at >= 0; at--) {
    const rule = sheet.cssRules[at];
    if (rule instanceof CSSMediaRule) aimTheme(rule);
    if (!(rule instanceof CSSStyleRule)) continue;
    const names = selectors(rule);
    // Its text, whole: a longhand on its own can print a value that doesn't read back.
    const text = rule.style.cssText;
    sheet.deleteRule(at);
    for (const reach of REACHES) {
      const selector = names
        .filter((name) => !isKept(name, reach))
        .map((name) => aim(name, reach))
        .join(", ");
      if (!selector) continue;
      sheet.insertRule(`${selector} { ${text} }`, at);
      const { style, cssRules } = sheet.cssRules[at] as CSSStyleRule;
      for (const name of [...style]) {
        const [own] = valueOf(style, name);
        if (reachOf(own) !== reach) style.removeProperty(own);
      }
      if (!style.length || cssRules.length) sheet.deleteRule(at);
    }
  }
}

/** A comment, an address without quotes, an escape or a string. Only these spaces are any to CSS: a wide one opens an address. */
const PIECE =
  /\/\*[^]*?(?:\*\/|$)|url\((?![ \t\n\r\f]*["'])(?:\\[^]|[^)\\])*\)?|\\[^]?[\w\u0080-\uffff-]*|"(?:\\(?:\r\n|[^])|[^"\\\n\r\f])*"?|'(?:\\(?:\r\n|[^])|[^'\\\n\r\f])*'?/gi;
const CLOSING: Record<string, string> = { "(": ")", "[": "]", "{": "}" };

/** The text of a theme for the browser to read, without what could hide a bracket: comments, escapes, and what an address or a broken string holds. Undefined when its brackets stand in each other too deep, or a selector or declaration goes on too long. */
export function legible(css: string): string | undefined {
  const text = css
    .replace(PIECE, (piece) => {
      if (/^url/i.test(piece)) return "url()";
      if (/^["']/.test(piece))
        return piece.length <= MOST_OF_STRING && /^(["'])[^\\]*\1$/.test(piece)
          ? piece
          : '""';
      return " ";
    })
    // Chrome 159 ends the page over one in `min()` or `abs()`.
    .replace(/\brandom\(/gi, "none(");
  const open: string[] = [];
  let whole = 0;
  let part = 0;
  let longest = 0;
  for (const mark of text.replace(/"[^"]*"|'[^']*'/g, (string) =>
    " ".repeat(string.length),
  )) {
    // In brackets, but for those of a rule, these end nothing.
    const ends = "{};,".includes(mark) && open.every((each) => each === "}");
    if (ends && mark !== ",") {
      // A selector goes on to its comma, a declaration past it.
      if ((mark === "{" ? longest : whole) > LONGEST) return undefined;
      whole = part = longest = 0;
    } else {
      whole++;
      part = ends ? 0 : part + 1;
      longest = Math.max(longest, part);
    }
    const closing = CLOSING[mark];
    if (closing && open.push(closing) > DEEPEST) return undefined;
    if (mark === open.at(-1)) open.pop();
  }
  return whole > LONGEST ? undefined : text;
}

/** The text of a stylesheet's rules. */
export const textOf = (sheet: CSSStyleSheet): string =>
  [...sheet.cssRules].map((rule) => rule.cssText).join("\n");
