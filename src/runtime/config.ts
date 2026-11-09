import { buildConfigCss, flatten, THEMES } from "./sheet.ts";
import {
  DEFAULTS_CSS,
  SETTINGS,
  type Config,
  type Theme,
} from "./tokens.generated.ts";

let current: Config = {};
let settings = new Map<string, string>();
/** The configuration of each area, by its id. */
const areas = new Map<string, Config>();
const listeners = new Set<() => void>();

/** The kit's defaults of every global token, on the page root. */
export const defaultsSheet = new CSSStyleSheet();
defaultsSheet.replaceSync(DEFAULTS_CSS);

/** The host's values and theme, on the page root after the defaults, and each area's on its `<swell-ui>`. */
export const configSheet = new CSSStyleSheet();
configSheet.replaceSync(buildConfigCss(current));

document.adoptedStyleSheets.push(defaultsSheet, configSheet);

function apply() {
  configSheet.replaceSync(buildConfigCss(current, areas));
  for (const listener of listeners) listener();
}

/**
 * Replaces the whole configuration, its theme included; with no configuration, restores the defaults.
 * With `id`, replaces the configuration of that area instead: its tokens and theme apply inside every `<swell-ui config="id">`, and no configuration removes it.
 */
export function configure(config?: Config | null, id?: string): void {
  if (id !== undefined && (typeof id !== "string" || !id)) {
    console.warn(
      `Swell UI: an area's id is a non-empty string, not ${JSON.stringify(id)}`,
    );
    return;
  }
  const flattened = flatten(config, id);
  for (const warning of flattened.warnings) console.warn(warning);
  if (id === undefined) {
    current = flattened.config;
    settings = flattened.settings;
  } else if (config === undefined || config === null) areas.delete(id);
  else areas.set(id, flattened.config);
  apply();
}

/** Chooses the light theme, the dark one, or the system setting, and keeps the rest of the configuration. */
export function setTheme(theme: Theme): void {
  if (!THEMES.includes(theme)) {
    console.warn(
      `Swell UI: unknown theme ${JSON.stringify(theme)}; it takes ${THEMES.join(", ")}`,
    );
    return;
  }
  current = { ...current, theme };
  apply();
}

/** The theme of the page's own `color-scheme`. */
function pageTheme(): Theme {
  const scheme = getComputedStyle(document.documentElement).colorScheme;
  const dark = scheme.includes("dark");
  if (dark && scheme.includes("light")) return "system";
  return dark ? "dark" : "light";
}

/** A copy of the applied configuration with the theme in effect, for app frames; with `id`, a copy of that area's own configuration. */
export function getConfig(id?: string): Config {
  if (id !== undefined) return structuredClone(areas.get(id) ?? {});
  const config = structuredClone(current);
  return { ...config, theme: config.theme ?? pageTheme() };
}

/** The value of setting `name` on `node`: the host's, else the kit's default; `undefined` when the node has none. */
export function resolveSetting(node: string, name: string): string | undefined {
  const key = `${node}.${name}`;
  return settings.get(key) ?? SETTINGS[key]?.default;
}

/** Calls `listener` after every `configure` and `setTheme`; returns the unsubscribe function. */
export function onChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
