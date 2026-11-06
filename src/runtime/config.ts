import { buildConfigCss, flatten } from "./sheet.ts";
import {
  DEFAULTS_CSS,
  SETTINGS,
  type Config,
  type Theme,
} from "./tokens.generated.ts";

const THEMES: readonly Theme[] = ["light", "dark", "auto"];

let current: Config = {};
let theme: Theme = "light";
let settings = new Map<string, string>();
const listeners = new Set<() => void>();

/** The kit's defaults of every global token, on the page root. */
export const defaultsSheet = new CSSStyleSheet();
defaultsSheet.replaceSync(DEFAULTS_CSS);

/** The host's values and the theme, on the page root, after the defaults. */
export const configSheet = new CSSStyleSheet();
configSheet.replaceSync(buildConfigCss(current, theme));

document.adoptedStyleSheets.push(defaultsSheet, configSheet);

function apply() {
  configSheet.replaceSync(buildConfigCss(current, theme));
  for (const listener of listeners) listener();
}

/** Replaces the whole configuration. */
export function configure(config: Config): void {
  const flattened = flatten(config);
  for (const warning of flattened.warnings) console.warn(warning);
  current = structuredClone(config);
  settings = flattened.settings;
  apply();
}

/** Chooses the light theme, the dark one, or the system setting. */
export function setTheme(next: Theme): void {
  if (!THEMES.includes(next)) {
    console.warn(
      `Swell UI: unknown theme ${JSON.stringify(next)}; it takes ${THEMES.join(", ")}`,
    );
    return;
  }
  theme = next;
  apply();
}

/** The configuration and the theme, for app frames. */
export function getConfig(): { config: Config; theme: Theme } {
  return { config: structuredClone(current), theme };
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
