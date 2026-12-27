import { cut, isColor, safe } from "./values.ts";

/** What a theme's CSS may hold, in characters: the time to read it grows faster than its length. */
export const MOST = 65_536;
/** How deep its brackets may stand in each other: at some thousand the browser's own parser ends the page. */
export const DEEPEST = 50;
/** What one selector and one list of selectors may hold: WebKit throws at a selector without end. */
const MOST_OF_SELECTOR = 200;
const MOST_SELECTORS = 100;
/** The longhands of one rule: `all` has some four hundred, and WebKit takes its time for each. */
const MOST_OF_RULE = 150;

/** What a property goes through: the states that a theme's rule of it doesn't reach. */
type Reach = "size" | "corner" | "paint" | "line";
const REACHES: readonly (readonly [Reach, RegExp])[] = [
  // The shape of an element stays through every state, and changes in none that a press goes through: a button that grows under it jumps away. The control scale holds the size of its text.
  [
    "size",
    /^(?:border-(?!image)[a-z-]*(?:width|style)|font-(?!size)[a-z-]+|letter-spacing|text-transform)$/,
  ],
  ["corner", /^border-[a-z-]*radius$/],
  // The paint leaves the look of an error, a success and a chosen box to the kit.
  [
    "paint",
    /^(?:background-[a-z-]+|color|text-shadow|text-decoration(?:-(?:line|style|color))?)$/,
  ],
  // The lines leave the focus of a field to it too.
  ["line", /^(?:border-(?!image)[a-z-]*color|box-shadow)$/],
];
const reachOf = (name: string): Reach =>
  REACHES.find(([, names]) => names.test(name))?.[0] ?? "paint";

const ATTRIBUTE = String.raw`\[(?:variant|appearance|size|type|shape|placement|disabled)(?:="[a-z0-9-]+")?\]`;
const STATE = String.raw`:(?:hover|active|focus|focus-visible|focus-within|disabled|state\([a-z-]+\))`;
const NOT = String.raw`:not\(${ATTRIBUTE}(?:, ${ATTRIBUTE})*\)`;

/** An element of the kit by its tag, narrowed by its look and its state, and maybe one of its parts: `swell-button:not([variant]):hover`, `swell-tabs::part(tab chosen)`. */
const SELECTOR = new RegExp(
  `^(swell(?:-[a-z]+)+)((?:${ATTRIBUTE}|${STATE}|${NOT})*)(?:(::part\\([a-z]+(?: [a-z]+)*\\))((?:${STATE})*))?$`,
);

/** The states a theme's paint doesn't reach. */
const KEPT = `[success], [type="danger"], [type="success"], [type="warning"], [variant="destructive"]`;
/** The same in a selector of a theme, which never applies its paint. */
const NEVER =
  /\[(?:type="(?:danger|success|warning)"|variant="destructive")\](?![^(]*\))/;
/** The fields that show their focus, and what's wrong with them, in the border and the shadow of their frame; the rest have an outline, which a theme can't set. */
const FIELDS = /^swell-(?:input|textarea|select|lookup)$/;
/** The boxes whose look says whether they're chosen: a picture or a shadow could draw the other answer. */
const CHOICES = /^swell-(?:checkbox|switch)::/;
/** The segments of a track that aren't asked for as the chosen one, whose marker lies under them. */
const SEGMENTS =
  /^swell-(?:radio-option(?!.*:state\(checked\))|tabs.*::part\(tab\))/;
/** The elements that lie over what follows them on the page, as they're positioned: so does their shadow. */
const LIFTED =
  /^swell-(?:select\b.*::part\(frame|file|disclosure|thumbnail|tabs|[a-z]+-chart|bar-list)/;
/** The elements with words of their own. The shadow of a text goes on into everything that another one holds, the errors too. */
const WORDS = /^swell-(?:badge|button|chip|link|menu-item|tabs|text)\b/;
/** The states a press goes through. */
const PRESSED = /:(?:hover|active|focus)|:state\(focused\)/;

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
  /^(?:border-image-[a-z]+:(?:none|stretch|100%|0|1)?|text-decoration-thickness:(?:auto|initial)|font-size-adjust:none|line-height:(?:normal)?)$/;

const LINE_STYLE =
  /^(?:none|hidden|solid|dashed|dotted|double|groove|ridge|inset|outset)$/;

/** The pixels of a length in `px`, `em` or `rem`; undefined for anything else, such as a sum. */
function pixels(text: string): number | undefined {
  const [, size, unit] =
    /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(px|r?em)?$/i.exec(text) ?? [];
  if (!size || (!unit && Number(size) !== 0)) return undefined;
  return Number(size) * (unit && !/px/i.test(unit) ? 16 : 1);
}

/** A width that thickens a line, and can't lay a border over what's around it. */
const isWidth = (value: string, most = 12): boolean => {
  const width = pixels(value) ?? 1;
  return (
    /^(?:thin|medium|thick|0|[\d.]+(?:px|r?em)|var\(--swell-border-width\))$/.test(
      value,
    ) &&
    width >= 0 &&
    width <= most
  );
};

/** Whether a shadow stays near its element: one laid over the line above could hide an error there, and one of an element that lies over the page the line below. */
function isNear(value: string, isText: boolean, isLifted: boolean): boolean {
  const layers = value === "none" ? [] : cut(value, /,/);
  return (
    layers.length <= (isText ? 2 : 4) &&
    layers.every((layer) => {
      const parts = cut(layer, /\s/).filter((part) => part !== "inset");
      const lengths = parts.map(pixels).filter((size) => size !== undefined);
      const [color, more] = parts.filter((part) => pixels(part) === undefined);
      if (more || (color && !isOwnColor(color))) return false;
      const [x = 0, y = 0, blur = 0, spread = 0] = lengths;
      const reach = spread + blur / 2;
      return isText
        ? Math.abs(x) <= 3 && Math.abs(y) <= 3 && blur <= 16
        : Math.abs(x) + reach <= 32 &&
            reach - y <= 16 &&
            (isLifted ? reach + y <= 16 : y <= 64);
    })
  );
}

/** A color, by a variable only when it's one of the kit: the page's own could hold the size of a shadow. */
const isOwnColor = (value: string): boolean =>
  isColor(value) &&
  (!/^var\(/i.test(value) || /^var\(\s*--swell-(?!dashboard-)/i.test(value));

/** The least a tile of a background measures, in square pixels: Firefox takes its time for each. */
const LEAST_TILE = 16;

/** Whether the layers of a background are few, and none is drawn in tiles without number. */
function isDrawn(name: string, value: string): boolean {
  const layers = cut(value, /,/);
  return (
    layers.length <= 8 &&
    layers.every((layer) => {
      // In a shorthand with `var()` the size follows a slash.
      const [before = "", ...after] = cut(layer, /\//);
      if (
        cut(before, /\s/).some(
          (part) => /^var\(\s*--swell-/i.test(part) && !isColor(part),
        )
      )
        return false;
      const sizes = name === "background-size" ? [before] : after;
      const parts = sizes.flatMap((size) => cut(size, /\s/));
      const isNumber = (part: string) => /^[-+.\d]/.test(part);
      // A hundredth of the element counts as a pixel, and the whole of it as a hundred.
      const [width = 100, height = 100] = parts
        .filter(isNumber)
        .map((part) => pixels(part.replace("%", "px")) ?? 0);
      return (
        width >= 1 &&
        height >= 1 &&
        width * height >= LEAST_TILE &&
        parts.every(
          (part) =>
            isNumber(part) ||
            /^[a-z-]+$/i.test(part) ||
            /gradient\(/i.test(part) ||
            isOwnColor(part),
        )
      );
    })
  );
}

/** Whether a theme may set `value`, on what `names` select. */
function fits(name: string, value: string, names: readonly string[]): boolean {
  if (!safe(value)) return false;
  // A value for a variable that isn't there would be a second one, which nothing here reads.
  if (/var\((?!\s*--[\w-]+\s*\))/i.test(value)) return false;
  const isChoice = names.some((each) => CHOICES.test(each));
  if (name === "text-shadow")
    return (
      names.every((each) => WORDS.test(each)) && isNear(value, true, false)
    );
  if (name === "box-shadow")
    return (
      !isChoice &&
      isNear(
        value,
        false,
        names.some((each) => LIFTED.test(each)),
      )
    );
  if (name.startsWith("background"))
    return isDrawn(name, value) && !(isChoice && /gradient\(/i.test(value));
  if (/^border-.*-width$/.test(name)) return isWidth(value, isChoice ? 4 : 12);
  if (/^border-.*-style$/.test(name)) return LINE_STYLE.test(value);
  // A line through the words of a card would go through the errors in it.
  if (/^text-decoration(?:-line)?$/.test(name))
    return cut(value, /\s/).every((part) =>
      /^[a-z-]+$/i.test(part) ? !/through/i.test(part) : isOwnColor(part),
    );
  if (name === "letter-spacing") {
    const space = value === "normal" ? 0 : pixels(value);
    return space !== undefined && space >= -0.5 && space <= 4;
  }
  return REACHES.some(([, known]) => known.test(name));
}

/** Writes the borders that `var()` stands in side by side, as they have no longhands to read, and a side without a line as one without a color: the kit's own line then still shows an error or a focus there, and nothing moves with it. */
function splitBorders(style: CSSStyleDeclaration): void {
  for (const border of ["border", ...SIDES]) {
    const text = style.getPropertyValue(border);
    if (!text.includes("var(") || style.getPropertyPriority(border)) continue;
    const parts = cut(text, /\s/);
    const width = parts.find((part) => isWidth(part));
    const line = parts.find((part) => LINE_STYLE.test(part));
    const [color = "currentcolor", more] = parts.filter(
      (part) => part !== width && part !== line,
    );
    if (!line || more || !CSS.supports("color", color)) continue;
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
    if (!/^(?:none|hidden)$/.test(value) && (pixels(value) ?? 1) >= 0.5)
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
  if (reach === "corner") return false;
  return (
    NEVER.test(name) ||
    (reach === "line" && /:focus-(?:visible|within)/.test(name))
  );
}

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

function cleanStyle(style: CSSStyleDeclaration, names: string[]): string[] {
  if (style.length > MOST_OF_RULE) {
    style.cssText = "";
    return [`all, more than ${String(MOST_OF_RULE)} properties,`];
  }
  const left: [string, string][] = [];
  const kept = new Set(
    REACHES.map(([reach]) => reach).filter((reach) =>
      names.every((name) => isKept(name, reach)),
    ),
  );
  splitBorders(style);
  for (const name of [...style]) {
    const [own, value] = valueOf(style, name);
    const reach = reachOf(own);
    if (
      value &&
      !kept.has(reach) &&
      fits(own, value, names) &&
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
    for (const [reach] of REACHES) {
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

/** A comment, an address without quotes, an escape or a string. */
const PIECE =
  /\/\*[^]*?(?:\*\/|$)|url\((?!\s*["'])(?:\\[^]|[^)\\])*\)?|\\[^]?[\w\u0080-\uffff-]*|"(?:\\(?:\r\n|[^])|[^"\\\n\r\f])*"?|'(?:\\(?:\r\n|[^])|[^'\\\n\r\f])*'?/gi;
const CLOSING: Record<string, string> = { "(": ")", "[": "]", "{": "}" };

/** The text of a theme for the browser to read, without what could hide a bracket: comments, escapes, and what an address or a broken string holds. Undefined when its brackets stand in each other too deep. */
export function legible(css: string): string | undefined {
  const text = css.replace(PIECE, (piece) => {
    if (/^url/i.test(piece)) return "url()";
    if (/^["']/.test(piece))
      return /^(["'])[^\\]*\1$/.test(piece) ? piece : '""';
    return " ";
  });
  const open: string[] = [];
  for (const mark of text.replace(/"[^"]*"|'[^']*'/g, "")) {
    const closing = CLOSING[mark];
    if (closing && open.push(closing) > DEEPEST) return undefined;
    if (mark === open.at(-1)) open.pop();
  }
  return text;
}

/** The text of a stylesheet's rules. */
export const textOf = (sheet: CSSStyleSheet): string =>
  [...sheet.cssRules].map((rule) => rule.cssText).join("\n");
