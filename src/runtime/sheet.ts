import { cssVar, REQUIRED_VARIANT_ROLES, VARIANT_ROLES } from "./css.ts";
import {
  DEFAULTS_CSS,
  GROUPS,
  SETTINGS,
  TOKENS,
  type Config,
  type Theme,
} from "./tokens.generated.ts";
import {
  cleanTheme,
  DEEPEST,
  legible,
  LONGEST,
  MOST,
  textOf,
} from "./theme-css.ts";
import { isTokenValue, plain, toCss } from "./values.ts";

export interface Flattened {
  /** Configured values by token name. */
  tokens: Map<string, unknown>;
  /** Configured settings by setting name, such as `button.secondary.appearance`. */
  settings: Map<string, string>;
  /** The theme the host chose; none means the page's `color-scheme`. */
  theme?: Theme;
  /** The accepted values, the theme included, at their configuration paths. */
  config: Config;
  /** One message per key or value that was skipped. */
  warnings: string[];
  /** The area the configuration belongs to; none for the page's. */
  area?: string;
  /** The host's own variants, the palettes the configuration adds to `color`. */
  variants: string[];
}

const ROLES: readonly string[] = VARIANT_ROLES;
/** The words a variant can't be named after: the element without a variant, the roles of a palette, and the keys that grouped an older configuration. */
const NOT_VARIANTS = new Set([
  "primary",
  ...ROLES,
  "ring",
  "variant",
  "size",
  "type",
  "state",
]);

export const THEMES: readonly Theme[] = ["light", "dark", "system"];

/** Every name that groups tokens or settings, such as `button.color` and `field.label`. */
const GROUP_NAMES = new Set(
  [...Object.keys(TOKENS), ...Object.keys(SETTINGS)].flatMap((name) =>
    name
      .split(".")
      .slice(1, -1)
      .map((_, i, parts) =>
        [name.split(".")[0], ...parts.slice(0, i + 1)].join("."),
      ),
  ),
);

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Writes an accepted `value` into the applied configuration at `configPath`, such as `components.button.border.radius`. */
function place(result: Flattened, configPath: string, value: unknown) {
  const keys = configPath.split(".");
  let node = result.config as Record<string, unknown>;
  for (const key of keys.slice(0, -1))
    node = (node[key] ??= {}) as Record<string, unknown>;
  node[keys.at(-1) as string] = plain(value);
}

/**
 * Reads a configuration into token and setting names: each key sits at its name, a component's under `components`.
 * No configuration, `undefined` or `null`, reads as an empty one.
 * The configuration of an area, named by `area`, holds tokens and a theme: its settings are reported and skipped.
 */
export function flatten(config: unknown, area?: string): Flattened {
  const result: Flattened = {
    tokens: new Map(),
    settings: new Map(),
    config: {},
    warnings: [],
    area,
    variants: [],
  };
  if (config === undefined || config === null) return result;
  if (!isObject(config)) {
    result.warnings.push("Swell UI: the configuration is not an object");
    return result;
  }
  for (const [key, value] of Object.entries(config)) {
    if (key === "theme") {
      if (THEMES.includes(value as Theme)) {
        result.theme = value as Theme;
        place(result, key, value);
      } else
        result.warnings.push(
          `Swell UI: theme is ${JSON.stringify(value)}; it takes ${THEMES.join(", ")}`,
        );
    } else if (key === "css") {
      readCss(result, value);
    } else if (key === "components") {
      for (const [component, values] of Object.entries(
        isObject(value) ? value : {},
      )) {
        if (GROUPS[component] === "components")
          readGroup(result, component, values, `components.${component}`);
        else
          result.warnings.push(
            `Swell UI: unknown component components.${component} in the configuration`,
          );
      }
    } else if (GROUPS[key] === "global") {
      readGroup(result, key, value, key);
    } else {
      result.warnings.push(
        `Swell UI: unknown group ${key} in the configuration`,
      );
    }
  }
  return result;
}

/** Reads a theme's CSS and keeps the paint of the kit's elements in it. */
function readCss(result: Flattened, value: unknown) {
  if (typeof value !== "string" || result.area !== undefined) {
    result.warnings.push(
      result.area === undefined
        ? "Swell UI: css takes a text"
        : `Swell UI: css applies to the whole page; the configuration of area ${JSON.stringify(result.area)} skips it`,
    );
    return;
  }
  const sheet = new CSSStyleSheet();
  const readable = value.length <= MOST ? legible(value) : undefined;
  if (readable !== undefined) sheet.replaceSync(readable);
  const left = cleanTheme(sheet);
  const text = textOf(sheet);
  if (readable === undefined || text.length > MOST) {
    result.warnings.push(
      `Swell UI: css takes up to ${String(MOST)} characters, with brackets up to ${String(DEEPEST)} deep in each other and up to ${String(LONGEST)} in one selector or declaration, and none of this one applies${readable === undefined ? "" : `: with a line for each side of its borders and corners, the browser reads ${String(text.length)}`}`,
    );
    return;
  }
  if (left.length)
    result.warnings.push(
      `Swell UI: css paints the kit's elements and their parts; it leaves out ${left.slice(0, 20).join("; ")}${left.length > 20 ? `; and ${String(left.length - 20)} more` : ""}`,
    );
  place(result, "css", text);
}

function readGroup(
  result: Flattened,
  group: string,
  value: unknown,
  configPath: string,
) {
  if (!isObject(value)) {
    result.warnings.push(`Swell UI: ${configPath} is not an object`);
    return;
  }
  for (const [key, child] of Object.entries(value))
    read(result, `${group}.${key}`, child, `${configPath}.${key}`);
}

function read(
  result: Flattened,
  name: string,
  value: unknown,
  configPath: string,
) {
  const setting = SETTINGS[name];
  if (setting && result.area !== undefined) {
    result.warnings.push(
      `Swell UI: ${configPath} is a setting, which applies to the whole page; the configuration of area ${JSON.stringify(result.area)} skips it`,
    );
    return;
  }
  if (setting) {
    if (typeof value === "string" && setting.values.includes(value)) {
      result.settings.set(name, value);
      place(result, configPath, value);
    } else
      result.warnings.push(
        `Swell UI: ${configPath} is ${JSON.stringify(value)}; it takes ${setting.values.join(", ")}`,
      );
    return;
  }
  if (TOKENS[name]) {
    // The copy is checked and kept, so a host that changes its object later, or a getter, changes nothing `configure` didn't check.
    const copy = plain(value);
    if (isTokenValue(name, copy)) {
      result.tokens.set(name, copy);
      place(result, configPath, copy);
    } else
      result.warnings.push(
        `Swell UI: ${configPath} takes a CSS value of its type without ; { } !, comments or addresses, not ${JSON.stringify(value)}`,
      );
    return;
  }
  if (isObject(value) && GROUP_NAMES.has(name)) {
    for (const [key, child] of Object.entries(value))
      read(result, `${name}.${key}`, child, `${configPath}.${key}`);
    return;
  }
  const [group, variant, ...deeper] = name.split(".");
  if (group === "color" && variant && deeper.length === 0 && isObject(value)) {
    readVariant(result, variant, value, configPath);
    return;
  }
  result.warnings.push(
    `Swell UI: unknown key ${configPath} in the configuration`,
  );
}

/** Reads a host's own variant, a palette of `color`; one that isn't a whole palette with a fitting name is reported and skipped. */
function readVariant(
  result: Flattened,
  variant: string,
  palette: Record<string, unknown>,
  configPath: string,
) {
  if (!/^[a-z][a-z0-9-]*$/.test(variant) || NOT_VARIANTS.has(variant)) {
    result.warnings.push(
      `Swell UI: ${configPath} isn't a variant's name: a variant is a lowercase word other than ${[...NOT_VARIANTS].join(", ")}; the configuration is keyed by token names`,
    );
    return;
  }
  const colors = new Map<string, unknown>();
  let whole = true;
  // The palette's roles, and those under the pointer as `hover.<role>`
  const entries = Object.entries(palette).flatMap(([role, value]) =>
    role === "hover" && isObject(value)
      ? Object.entries(value).map(([hover, color]) => [`hover.${hover}`, color])
      : [[role, value]],
  ) as [string, unknown][];
  for (const [role, value] of entries) {
    if (value === undefined) continue;
    const name = `color.${variant}.${role}`;
    const copy = plain(value);
    const hover = role.startsWith("hover.") ? role.slice(6) : null;
    if (
      hover === null
        ? !ROLES.includes(role)
        : !(REQUIRED_VARIANT_ROLES as readonly string[]).includes(hover)
    ) {
      result.warnings.push(
        `Swell UI: ${configPath}.${role} is not a palette role; a variant holds ${ROLES.join(", ")} and, in hover, ${REQUIRED_VARIANT_ROLES.join(", ")}`,
      );
      whole = false;
    } else if (!isTokenValue(name, copy)) {
      result.warnings.push(
        `Swell UI: ${configPath}.${role} takes a color without ; { } !, comments or addresses, not ${JSON.stringify(value)}`,
      );
      whole = false;
    } else colors.set(name, copy);
  }
  const missing = REQUIRED_VARIANT_ROLES.filter(
    (role) => !colors.has(`color.${variant}.${role}`),
  );
  if (missing.length > 0 && whole)
    result.warnings.push(
      `Swell UI: ${configPath} is a variant without ${missing.join(", ")}; a variant holds ${REQUIRED_VARIANT_ROLES.join(", ")}`,
    );
  if (missing.length > 0 || !whole) return;
  for (const [name, value] of colors) {
    result.tokens.set(name, value);
    place(result, `${configPath}.${name.split(".").slice(2).join(".")}`, value);
  }
  result.variants.push(variant);
}

const COLOR_SCHEME: Record<Theme, string> = {
  light: "light",
  dark: "dark",
  system: "light dark",
};

/** Zero for every duration under reduced motion, on the page root and in every area. */
export const REDUCED_MOTION = `@media (prefers-reduced-motion: reduce) { :root, swell-ui[config] { ${Object.entries(
  TOKENS,
)
  .filter(([, token]) => token.type === "duration")
  .map(([name]) => `${cssVar(name)}: 0ms;`)
  .join(" ")} } }`;

/** The global tokens whose default references another token, with that default: `--swell-focus-color: var(--swell-color-accent)`. */
const REFERENCES = [
  ...DEFAULTS_CSS.matchAll(/(--swell-[\w-]+): (var\(.*\));/g),
].map(([, name, value]) => [name as string, value as string] as const);

/** The declarations of configured values, with the color scheme of a chosen theme first. */
function declarations({ tokens, theme }: Flattened): string[] {
  const result = theme ? [`color-scheme: ${COLOR_SCHEME[theme]};`] : [];
  for (const [name, value] of tokens)
    result.push(`${cssVar(name)}: ${toCss(name, value)};`);
  return result;
}

const rule = (selector: string, body: string[]) =>
  `${selector} {${body.length ? ` ${body.join(" ")} ` : ""}}`;

/**
 * The configuration stylesheet: the page's values and theme on the page root, then each area's on its `<swell-ui config>`.
 * Inside an area, a token whose default references another one is declared again, so it follows the area's values, unless the page or the area gives it a value.
 */
export function buildConfigCss(
  page: Flattened,
  areas: ReadonlyMap<string, Flattened> = new Map(),
): string {
  const rules = [
    rule(":root", declarations(page)),
    "swell-ui:not([hidden]) { display: contents; }",
  ];
  for (const [id, area] of areas) {
    const given = new Set(
      [...page.tokens.keys(), ...area.tokens.keys()].map(cssVar),
    );
    const followed = REFERENCES.filter(([name]) => !given.has(name)).map(
      ([name, value]) => `${name}: ${value};`,
    );
    rules.push(
      rule(`swell-ui[config=${CSS.escape(id)}]`, [
        ...declarations(area),
        ...followed,
      ]),
    );
  }
  return [...rules, REDUCED_MOTION].join("\n");
}
