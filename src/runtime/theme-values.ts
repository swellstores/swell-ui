import { cut, hasLetters, isColor, safe } from "./values.ts";

/** Whether `value`, on what `names` select, is one that a theme may set. */
type Check = (value: string, names: readonly string[]) => boolean;

/** What a property goes through: the states that a theme's rule of it doesn't reach. */
export type Reach = "size" | "paint" | "line";

/** The elements that stand in a line of text, whose border and shadow lie over the lines around it. */
const INLINE = /^swell-(?:badge|chip|link)\b/;
/** What stands by itself or opens over the page: it has the room for a thick border and a deep, soft shadow. */
const BOXES =
  /^swell-(?:card|stats|table|calendar)(?!.*::)(?![a-z-])|::part\((?:column|dialog|panel|list|message|plain)\)/;
/** What holds too little for its corners to cut off: they may be round. */
const ROUND =
  /^swell-(?:badge|button|chip|checkbox|switch|thumbnail|divider|skeleton|quantity|menu-item|select-option|lookup-option|tabs.*::part|(?:input|select|lookup)\b.*::part\(frame)(?![a-z-])/;
/** What may have a picture for a ground. A line in one could strike out a price or what's typed, and a dot draw another answer. */
const GROUNDS =
  /^swell-(?:badge|board|button|calendar|card|chip|dialog|divider|empty|menu|popover|skeleton|stats|status|table(?!.*\b(?:row|cell)\b)|tabs|thumbnail|toast)(?![a-z-])/;
/** The elements with words of their own. The shadow of a text goes on into everything that another one holds, the errors too. */
const WORDS = /^swell-(?:badge|button|chip|link|menu-item|text|tabs.*::part)\b/;
/** The boxes whose look says whether they're chosen: a shadow or a border could draw the other answer. */
const CHOICES = /^swell-(?:checkbox|switch)\b/;

/** A check for some words, in any case. */
const among = (words: string) => {
  const all = new Set(words.split(" "));
  return (value: string) => all.has(value.toLowerCase());
};

/** The pixels of a length in `px` or `rem`; undefined for anything else, such as a sum. `em` would grow with the text around an element. */
export function pixels(text: string): number | undefined {
  const [, size, unit] =
    /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(px|rem)?$/i.exec(text) ?? [];
  if (!size || (!unit && Number(size) !== 0)) return undefined;
  return Number(size) * (unit?.toLowerCase() === "rem" ? 16 : 1);
}

const WIDTHS: Record<string, number> = {
  thin: 1,
  medium: 3,
  thick: 5,
  "var(--swell-border-width)": 1,
};
/** The width of a line, in pixels. */
export const widthOf = (value: string): number | undefined =>
  WIDTHS[value] ?? pixels(value);

export const isLine = among(
  "none hidden solid dashed dotted double groove ridge inset outset",
);

/** A width that thickens a line, and can't lay a border over what's around it or what it holds. */
const isWidth: Check = (value, names) => {
  const most = names.some((name) => /^swell-link\b/.test(name))
    ? 3
    : names.every((name) => BOXES.test(name))
      ? 12
      : 4;
  const width = widthOf(value) ?? -1;
  return width >= 0 && width <= most;
};

/** Corners that cut nothing off, as one of a dialog could a word or a button. A percentage would grow with it. */
const isRadius: Check = (value, names) => {
  const most = names.every((name) => ROUND.test(name)) ? 9999 : 32;
  return cut(value, /[\s/]/).every((part) => {
    const size = /^var\(--swell-[\w-]*radius\)$/.test(part) ? 0 : pixels(part);
    return size !== undefined && size >= 0 && size <= most;
  });
};

/** A color, by a variable only when it's one of the kit: the page's own could hold the size of a shadow. */
const isOwnColor = (value: string): boolean =>
  isColor(value) &&
  (!/^var\(/i.test(value) || /^var\(\s*--swell-(?!dashboard-)/i.test(value));

interface Shadow {
  x: number;
  y: number;
  blur: number;
  spread: number;
  isInset: boolean;
}
/** The layers of a shadow; undefined when there are more than `most`, or one isn't lengths and a color. */
function shadowsOf(value: string, most: number): Shadow[] | undefined {
  const layers = value === "none" ? [] : cut(value, /,/);
  const shadows = layers.flatMap((layer) => {
    const parts = cut(layer, /\s/).filter((part) => part !== "inset");
    const [x, y, blur = 0, spread = 0, ...more] = parts
      .map(pixels)
      .filter((size) => size !== undefined);
    const colors = parts.filter((part) => pixels(part) === undefined);
    return x === undefined ||
      y === undefined ||
      more.length ||
      colors.length > 1 ||
      !colors.every(isOwnColor)
      ? []
      : [{ x, y, blur, spread, isInset: /\binset\b/.test(layer) }];
  });
  return layers.length <= most && shadows.length === layers.length
    ? shadows
    : undefined;
}

/**
 * Whether a shadow leaves what's around its element to read: the price beside it, an error above or below, which an element that's positioned or fades lies over.
 * The middle of its soft edge stays near, and past that one layer goes on, so half of what it falls on shows through.
 */
const isNear: Check = (value, names) => {
  if (names.some((name) => CHOICES.test(name))) return value === "none";
  const near = names.some((name) => INLINE.test(name)) ? 4 : 8;
  const isBox = names.every((name) => BOXES.test(name));
  const soft = new Set<number>();
  return !!shadowsOf(value, 4)?.every(({ x, y, blur, spread, isInset }) => {
    // Inside, a line further in would strike out the words.
    if (isInset)
      return Math.max(Math.abs(x), Math.abs(y)) + spread <= 4 && blur <= 32;
    return [spread - y, spread - x, spread + x, spread + y].every(
      (edge, side) => {
        const end = edge + blur / 2;
        if (end <= near) return true;
        if (soft.has(side)) return false;
        soft.add(side);
        return isBox && side === 3
          ? edge <= 24 && edge - blur / 2 <= near && end <= 64
          : edge <= near && end <= (isBox ? 32 : near * 3);
      },
    );
  });
};

/** A shadow of words that leaves them to read: a glow, and one that stands off a little. */
const isWordShadow: Check = (value, names) => {
  const shadows = shadowsOf(value, 2);
  return (
    names.every((name) => WORDS.test(name)) &&
    !!shadows?.every(
      ({ x, y, blur }) => Math.abs(x) <= 2 && Math.abs(y) <= 2 && blur <= 16,
    ) &&
    shadows.filter(({ x, y }) => x || y).length <= 1
  );
};

/** A place in a gradient or a background: WebKit doesn't come back from a gradient that repeats from far away. */
function isPlace(text: string): boolean {
  const [, size, unit = ""] =
    /^([+-]?(?:\d+\.?\d*|\.\d+))(px|rem|%|deg|turn)?$/i.exec(text) ?? [];
  if (!size) return false;
  const most = { px: 2000, rem: 125, "%": 200, deg: 720, turn: 2 }[
    unit.toLowerCase()
  ];
  return Math.abs(Number(size)) <= (most ?? 0);
}

const isAim = among(
  "to at from in top right bottom left center circle ellipse closest-side closest-corner farthest-side farthest-corner srgb srgb-linear display-p3 lab oklab lch oklch hsl hwb shorter longer increasing decreasing hue",
);

/** One gradient of few stops, each a color with a place or two, or a place between two of them. */
function isGradient(value: string): boolean {
  const [, repeats, inside = ""] =
    /^(repeating-)?(?:linear|radial|conic)-gradient\((.*)\)$/is.exec(value) ??
    [];
  const parts = cut(inside, /,/).map((part) => cut(part, /\s/));
  const stops = parts.slice(
    parts[0]?.every((part) => isAim(part) || isPlace(part)) ? 1 : 0,
  );
  const first = stops[0]?.find(isPlace);
  return (
    stops.length >= 2 &&
    stops.length <= 16 &&
    stops.every(
      (stop) =>
        stop.filter(isPlace).length <= 2 &&
        stop.filter((part) => !isPlace(part)).length <= 1 &&
        stop.every((part) => isPlace(part) || isOwnColor(part)),
    ) &&
    (!repeats || first === undefined || parseFloat(first) === 0)
  );
}

/** The least a tile of a background measures, in square pixels: Firefox takes its time for each. */
const LEAST_TILE = 16;

const isTileWord = among("auto cover contain initial");
/** A size of a background. A hundredth of the element counts as a pixel, and the whole of it, also without a number, as a hundred. */
function isTile(parts: readonly string[]): boolean {
  const [width = 100, height = 100] = parts
    .filter(isPlace)
    .map((part) => pixels(part.replace("%", "px")) ?? 0);
  return (
    parts.every((part) => isPlace(part) || isTileWord(part)) &&
    width >= 1 &&
    height >= 1 &&
    width * height >= LEAST_TILE
  );
}

const isWhere = among("left right top bottom center initial");
const isHow = among(
  "none repeat no-repeat repeat-x repeat-y round space scroll border-box padding-box content-box initial",
);

/** A check for each layer of a background, of which there are few. */
const layers =
  (check: (parts: readonly string[]) => boolean): Check =>
  (value) => {
    const all = cut(value, /,/);
    return all.length <= 8 && all.every((layer) => check(cut(layer, /\s/)));
  };

/** The shorthand that `var()` stands in, whose sizes follow a slash. */
const isBackground: Check = (value, names) => {
  const isLayer = (part: string) =>
    isHow(part) ||
    isWhere(part) ||
    isOwnColor(part) ||
    (names.every((name) => GROUNDS.test(name)) && isGradient(part));
  return layers((parts) => {
    const at = parts.indexOf("/");
    const [places, sizes] =
      at < 0 ? [parts, undefined] : [parts.slice(0, at), parts.slice(at + 1)];
    return (
      places.every((part) => isPlace(part) || isLayer(part)) &&
      (!sizes || isTile(sizes.filter((part) => !isLayer(part))))
    );
  })(value.replaceAll("/", " / "), names);
};

const isUnderline = among("none underline solid double dotted dashed initial");

/** A list of fonts, by their names or a variable. WebKit takes its time for each one that isn't there. */
const isFonts: Check = (value) => {
  const names = cut(value, /,/);
  return (
    names.length <= 16 &&
    hasLetters(value) &&
    names.every((name) =>
      /^(?:"[^"]*"|'[^']*'|-?[a-z][\w-]*(?: [\w-]+)*|var\(\s*--[\w-]+\s*\))$/i.test(
        name,
      ),
    )
  );
};

/** Space between letters, also by the size of their own. A label in a narrow place has less room for it than a text. */
const isSpacing: Check = (value, names) => {
  const most = names.every((name) => /^swell-(?:badge|text)\b/.test(name))
    ? 4
    : 2;
  const space =
    value === "normal" ? 0 : pixels(value.replace(/([\d.])em$/i, "$1rem"));
  return space !== undefined && space >= -0.5 && space <= most;
};

const SIDE =
  "(?:top|right|bottom|left|block-start|block-end|inline-start|inline-end)";

const property = (reach: Reach, name: string, check: Check) =>
  [reach, new RegExp(`^${name}$`), check] as const;

/** Every property that a theme may set, with what it takes. */
const PROPERTIES = [
  // The shape of an element stays through every state, and changes in none that a press goes through: a button that grows under it jumps away, and one with new corners misses it. The control scale holds the size of its text.
  property("size", `border-${SIDE}-width`, isWidth),
  property("size", `border-${SIDE}-style`, isLine),
  property("size", "border-(?:[a-z]+-[a-z]+-)?radius", isRadius),
  property("size", "font-family", isFonts),
  property("size", "font-weight", (value) =>
    /^(?:normal|bold|bolder|lighter|[1-9]\d\d|1000|var\(\s*--swell-[\w-]*weight\s*\))$/i.test(
      value,
    ),
  ),
  // Firefox leans the words to any angle, until they're gone.
  property("size", "font-style", among("normal italic oblique")),
  property("size", "font-variant-caps", among("normal small-caps")),
  property("size", "letter-spacing", isSpacing),
  property(
    "size",
    "text-transform",
    among("none uppercase lowercase capitalize"),
  ),
  // The paint leaves the look of an error, a success and a chosen box to the kit.
  property("paint", "color", isColor),
  property("paint", "background", isBackground),
  property(
    "paint",
    "background-color",
    (value) => value === "initial" || isColor(value),
  ),
  property("paint", "background-image", (value, names) =>
    layers(
      ([part = "", ...more]) =>
        !more.length &&
        (/^(?:none|initial)$/.test(part) ||
          (names.every((name) => GROUNDS.test(name)) && isGradient(part))),
    )(value, names),
  ),
  property(
    "paint",
    "background-position(?:-[xy])?",
    layers((parts) => parts.every((part) => isPlace(part) || isWhere(part))),
  ),
  property("paint", "background-size", layers(isTile)),
  property(
    "paint",
    "background-(?:repeat|attachment|clip|origin)",
    layers((parts) => parts.every(isHow)),
  ),
  property("paint", "text-shadow", isWordShadow),
  // A line through the words of a card would go through the errors in it.
  property("paint", "text-decoration(?:-(?:line|style|color))?", (value) =>
    cut(value, /\s/).every((part) => isUnderline(part) || isOwnColor(part)),
  ),
  // The lines leave the focus of a field to it too.
  property("line", `border-${SIDE}-color`, isColor),
  property("line", "box-shadow", isNear),
];

/** What a property goes through; a theme's rule of one that isn't listed doesn't stay. */
export const reachOf = (name: string): Reach =>
  PROPERTIES.find(([, names]) => names.test(name))?.[0] ?? "paint";

/** Whether a theme may set `value`, on what `names` select. */
export const fits: (name: string, ...of: Parameters<Check>) => boolean = (
  name,
  value,
  names,
) =>
  safe(value) &&
  // A value for a variable that isn't there would be a second one, which nothing here reads.
  !/var\((?!\s*--[\w-]+\s*\))/i.test(value) &&
  !!PROPERTIES.find(([, known]) => known.test(name))?.[2](value, names);
