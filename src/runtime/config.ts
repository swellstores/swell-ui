import { buildConfigCss, flatten, THEMES } from "./sheet.ts";
import {
  DEFAULTS_CSS,
  SETTINGS,
  type Config,
  type Theme,
} from "./tokens.generated.ts";

let current: Config = {};
let settings = new Map<string, string>();
const listeners = new Set<() => void>();

/** The kit's defaults of every global token, on the page root. */
export const defaultsSheet = new CSSStyleSheet();
defaultsSheet.replaceSync(DEFAULTS_CSS);

/** The host's values and theme, on the page root, after the defaults. */
export const configSheet = new CSSStyleSheet();
configSheet.replaceSync(buildConfigCss(current));

document.adoptedStyleSheets.push(defaultsSheet, configSheet);

function apply() {
  configSheet.replaceSync(buildConfigCss(current));
  for (const listener of listeners) listener();
}

/** Replaces the whole configuration, its theme included; with no configuration, restores the defaults. */
export function configure(config?: Config | null): void {
  const flattened = flatten(config);
  for (const warning of flattened.warnings) console.warn(warning);
  current = flattened.config;
  settings = flattened.settings;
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

/** A copy of the applied configuration with the theme in effect, for app frames. */
export function getConfig(): Config {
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
