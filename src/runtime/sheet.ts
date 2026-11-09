import { cssVar } from "./css.ts";
import {
  ATTRIBUTES,
  DEFAULTS_CSS,
  GROUPS,
  SETTINGS,
  STATES,
  TOKENS,
  type Attribute,
  type Config,
  type Theme,
} from "./tokens.generated.ts";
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
}

export const THEMES: readonly Theme[] = ["light", "dark", "system"];

const SERVICE_KEYS = new Set<string>(["variant", "size", "type", "state"]);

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
 * Reads a configuration into token and setting names, without the service keys.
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

/** The service key `key` goes under in `group`: its attribute, such as `variant` for `secondary`, or `state` for a state. */
function serviceKeyOf(group: string, key: string): string | undefined {
  if (STATES[group]?.includes(key)) return "state";
  const attributes = ATTRIBUTES[group] ?? {};
  return Object.keys(attributes).find((attribute) =>
    attributes[attribute as Attribute]?.includes(key),
  );
}

/** The values of service key `key` in `group`: an attribute's values or the states. */
const serviceValues = (group: string, key: string) =>
  key === "state" ? STATES[group] : ATTRIBUTES[group]?.[key as Attribute];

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
  for (const [key, child] of Object.entries(value)) {
    const misplaced = serviceKeyOf(group, key);
    if (misplaced) {
      result.warnings.push(
        `Swell UI: ${configPath}.${key} goes under ${misplaced}: ${configPath}.${misplaced}.${key}`,
      );
      continue;
    }
    const values = SERVICE_KEYS.has(key)
      ? serviceValues(group, key)
      : undefined;
    if (values && isObject(child)) {
      for (const [attributeValue, nested] of Object.entries(child)) {
        if (values.includes(attributeValue)) {
          read(
            result,
            `${group}.${attributeValue}`,
            nested,
            `${configPath}.${key}.${attributeValue}`,
          );
        } else {
          result.warnings.push(
            `Swell UI: unknown ${key} ${configPath}.${key}.${attributeValue} in the configuration`,
          );
        }
      }
    } else {
      read(result, `${group}.${key}`, child, `${configPath}.${key}`);
    }
  }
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
        `Swell UI: ${configPath} takes a CSS value of its type without ; { } ! or comments, not ${JSON.stringify(value)}`,
      );
    return;
  }
  if (isObject(value) && GROUP_NAMES.has(name)) {
    for (const [key, child] of Object.entries(value))
      read(result, `${name}.${key}`, child, `${configPath}.${key}`);
    return;
  }
  result.warnings.push(
    `Swell UI: unknown key ${configPath} in the configuration`,
  );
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
