import { cut, hasLetters, isColor, safe } from "./values.ts";

/** Whether `value`, on what `names` select, is one that a theme may set. */
type Check = (value: string, names: readonly string[]) => boolean;

/** What a property goes through: the states that a theme's rule of it doesn't reach. */
export type Reach = "size" | "paint" | "line";

/** The elements that may stand in a line of text, whose shadow lies over the lines around it. */
const INLINE = /^swell-(?:badge|chip)\b/;
/** A link is part of its line: what stands out of it covers the words above. */
const isLink = (name: string): boolean => /^swell-link\b/.test(name);
/** What stands by itself or opens over the page: it has the room for a thick border and a deep, soft shadow. */
const BOXES =
  /^swell-(?:card|stats|table|calendar)(?!.*::)(?![a-z-])|::part\((?:column|dialog|panel|list|message|plain)\)/;
/** What holds too little for its corners to cut off: they may be round. */
const ROUND =
  /^swell-(?:badge|button|chip|checkbox|switch|thumbnail|divider|skeleton|quantity|menu-item|select-option|lookup-option|tabs.*::part|(?:input|select|lookup)\b.*::part\(frame)(?![a-z-])/;
/** What may have a gradient for a ground. In a field or a choice it would run under what's typed, or draw another answer, and in a row under a price. */
const GROUNDS =
  /^swell-(?:badge|board|button|calendar|card|chip|dialog|divider|empty|menu|popover|skeleton|stats|status|table(?!.*\b(?:row|cell)\b)|tabs.*::part|thumbnail|toast)(?![a-z-])/;
/** The elements with words of their own. The shadow of a text goes on into everything that another one holds, the errors too. */
const WORDS =
  /^swell-(?:badge|button|chip|link|menu-item|stat|text|tabs.*::part)\b/;
/** What holds the host's own words with no ground of its own under them: a color or a type would go on into them, and white ones stand on the host's white. */
const HOLDERS = /^swell-(?:disclosure|tab|tabs(?!.*::))(?![a-z-])/;
/** What an element passes on to the words in it. */
const PASSED = /^(?:color|font-.*|letter-spacing|text-.*)$/;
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

/** A line of a choice draws no ring in a ring, as `double` does: with a ground it's the dot of a chosen one. */
const isLineOf: Check = (value, names) =>
  isLine(value) &&
  (value !== "double" || !names.some((name) => CHOICES.test(name)));

/** A width that thickens a line, and can't lay a border over what's around it or what it holds. */
const isWidth: Check = (value, names) => {
  const most = names.some(isLink)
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
  if (names.some((name) => CHOICES.test(name) || isLink(name)))
    return value === "none";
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

/** A place in a gradient or a background: WebKit doesn't come back from one that's far away. */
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
  "to at in top right bottom left center circle ellipse farthest-corner srgb srgb-linear display-p3 lab oklab lch oklch hsl hwb",
);
/** How far the colors of a gradient stand apart, in hundredths of its length: any nearer, and a dark one between two light ones is a line through the words of a badge. */
const APART: Record<string, number> = { linear: 45, radial: 60 };

/** A gradient that runs smoothly from one end of the element to the other, so nothing can be drawn with it: no edge, no line and no dot. */
function isGradient(value: string): boolean {
  const [, kind = "", inside = ""] =
    /^(linear|radial)-gradient\((.*)\)$/is.exec(value) ?? [];
  const parts = cut(inside, /,/).map((part) => cut(part, /\s/));
  const [aim = []] = parts;
  const isAimed = aim.every((part) => isAim(part) || isPlace(part));
  // A size of its own, which stands before `at`, would make a dot of it.
  const size = aim.slice(0, aim.includes("at") ? aim.indexOf("at") : undefined);
  if (isAimed && /^radial$/i.test(kind) && size.some(isPlace)) return false;
  const stops = parts.slice(isAimed ? 1 : 0).map((stop) => ({
    colors: stop.filter(isOwnColor),
    places: stop.filter((part) => /^(?:[+-]?[\d.]+%|0(?:px)?)$/i.test(part)),
    of: stop.length,
  }));
  if (
    stops.length < 2 ||
    stops.length > 3 ||
    !stops.every(
      ({ colors, places, of }) =>
        colors.length === 1 && places.length <= 1 && of === 1 + places.length,
    )
  )
    return false;
  const last = stops.length - 1;
  const at = stops.map(({ places: [place] }, index) =>
    place === undefined ? (index / last) * 100 : parseFloat(place),
  );
  // The place in the middle of two that are given.
  if (last === 2 && !stops[1]?.places.length)
    at[1] = ((at[0] ?? 0) + (at[2] ?? 0)) / 2;
  const least = APART[kind.toLowerCase()] ?? 100;
  return at.every(
    (place, index) =>
      Math.abs(place) <= 200 &&
      (!index || place - (at[index - 1] ?? 0) >= least),
  );
}

const isTileWord = among("auto cover contain initial");
/** A size of a background that covers the element: a tile would be a line or a dot of its own. */
const isTile = (part: string): boolean =>
  isTileWord(part) || /^[12]\d\d%$/.test(part);
/** A place of a background. One in pixels would show where it ends. */
const isWhere = (part: string): boolean =>
  /^(?:left|right|top|bottom|center|initial|0(?:px)?|[+-]?[\d.]+%)$/i.test(
    part,
  );
const isHow = among(
  "none repeat no-repeat repeat-x repeat-y round space scroll border-box padding-box content-box initial",
);

/** A check for a background of one gradient, maybe over a second layer that holds the color. */
const layers =
  (check: (parts: readonly string[]) => boolean): Check =>
  (value) => {
    const all = cut(value, /,/);
    return all.length <= 2 && all.every((layer) => check(cut(layer, /\s/)));
  };

/** Whether a layer is a gradient, on what may have one. */
const isPicture = (part: string, names: readonly string[]): boolean =>
  names.every((name) => GROUNDS.test(name)) && isGradient(part);
/** Two gradients that let each other through in the middle would be a line. */
const isOne = (value: string): boolean =>
  (value.match(/gradient\(/gi)?.length ?? 0) <= 1;

/** The shorthand that `var()` stands in, whose sizes follow a slash. */
const isBackground: Check = (value, names) =>
  isOne(value) &&
  layers((parts) => {
    const at = parts.indexOf("/");
    return parts.every(
      (part, index) =>
        index === at ||
        isHow(part) ||
        isOwnColor(part) ||
        isPicture(part, names) ||
        (at >= 0 && index > at ? isTile(part) : isWhere(part)),
    );
  })(value.replaceAll("/", " / "), names);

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
  if (value === "normal") return true;
  const isRoomy = names.every((name) => /^swell-(?:badge|text)\b/.test(name));
  const em = /^([+-]?[\d.]+)em$/i.exec(value)?.[1];
  // As pixels of a text of 14px, which most of the kit's are.
  const space = em === undefined ? pixels(value) : Number(em) * 14;
  return space !== undefined && space >= -0.5 && space <= (isRoomy ? 4.2 : 2.1);
};

const SIDE =
  "(?:top|right|bottom|left|block-start|block-end|inline-start|inline-end)";

const property = (reach: Reach, name: string, check: Check) =>
  [reach, new RegExp(`^${name}$`), check] as const;

/** Every property that a theme may set, with what it takes. */
const PROPERTIES = [
  // The first that fits a name counts. A link has a line below, as the one above it would cover the words there, and without that no box.
  property(
    "size",
    `border-(?!bottom|block-end)${SIDE}-width`,
    (value, names) => isWidth(value, names) && !names.some(isLink),
  ),
  property(
    "size",
    `border-(?!bottom|block-end)${SIDE}-style`,
    (value, names) => isLineOf(value, names) && !names.some(isLink),
  ),
  // The shape of an element stays through every state, and changes in none that a press goes through: a button that grows under it jumps away, and one with new corners misses it. The control scale holds the size of its text.
  property("size", `border-${SIDE}-width`, isWidth),
  property("size", `border-${SIDE}-style`, isLineOf),
  property("size", "border-(?:[a-z]+-[a-z]+-)?radius", isRadius),
  property("size", "font-family", isFonts),
  property("size", "font-weight", (value) =>
    /^(?:normal|bold|bolder|lighter|[1-9]\d\d|1000|var\(\s*--swell-[\w-]*weight\s*\))$/i.test(
      value,
    ),
  ),
  // Firefox leans the words to any angle, until they're gone.
  property("size", "font-style", among("normal italic oblique")),
  property(
    "size",
    "font-variant-caps",
    among("normal small-caps all-small-caps"),
  ),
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
  property(
    "paint",
    "background-image",
    (value, names) =>
      isOne(value) &&
      layers(
        ([part = "", ...more]) =>
          !more.length &&
          (/^(?:none|initial)$/.test(part) || isPicture(part, names)),
      )(value, names),
  ),
  property(
    "paint",
    "background-position(?:-[xy])?",
    layers((parts) => parts.every(isWhere)),
  ),
  property(
    "paint",
    "background-size",
    layers((parts) => parts.every(isTile)),
  ),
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

/** Whether a theme's text may hold `name`: a property, or a shorthand of some. */
export const isKnown = (name: string): boolean =>
  /^(?:background|border(?:-(?!image)[a-z]+){0,2}|text-decoration)$/.test(
    name,
  ) || PROPERTIES.some(([, names]) => names.test(name));

/** Whether a theme may set `value`, on what `names` select. */
export const fits: (name: string, ...of: Parameters<Check>) => boolean = (
  name,
  value,
  names,
) =>
  safe(value) &&
  // A value for a variable that isn't there would be a second one, which nothing here reads.
  !/var\((?!\s*--[\w-]+\s*\))/i.test(value) &&
  !(PASSED.test(name) && names.some((of) => HOLDERS.test(of))) &&
  !!PROPERTIES.find(([, known]) => known.test(name))?.[2](value, names);
