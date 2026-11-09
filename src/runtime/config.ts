import { buildConfigCss, flatten, THEMES } from "./sheet.ts";
import {
  DEFAULTS_CSS,
  SETTINGS,
  type Config,
  type Theme,
} from "./tokens.generated.ts";

/** The configuration of a page: one per document, whichever copy of the kit loaded first. */
interface Runtime {
  /** The release of the copy that holds the configuration. */
  version: string;
  /** The host's values and theme, on the page root after the defaults, and each area's on its `<swell-ui>`. */
  configSheet: CSSStyleSheet;
  /**
   * Replaces the whole configuration, its theme included; with no configuration, restores the defaults.
   * With `id`, replaces the configuration of that area instead: its tokens and theme apply inside every `<swell-ui config="id">`, and no configuration removes it.
   */
  configure: (config?: Config | null, id?: string) => void;
  /** Chooses the light theme, the dark one, or the system setting, and keeps the rest of the configuration. */
  setTheme: (theme: Theme) => void;
  /** A copy of the applied configuration with the theme in effect, for app frames; with `id`, a copy of that area's own configuration. */
  getConfig: (id?: string) => Config;
  /** The value of setting `name` on `node`: the host's, else the kit's default; `undefined` when the node has none. */
  resolveSetting: (node: string, name: string) => string | undefined;
  /** Calls `listener` after every `configure` and `setTheme`; returns the unsubscribe function. */
  onChange: (listener: () => void) => () => void;
}

const RUNTIME = Symbol.for("swell-ui.runtime");

/** The release of this copy; a development build has none. */
const VERSION =
  typeof __SWELL_UI_VERSION__ === "string"
    ? __SWELL_UI_VERSION__
    : "development";

/** The theme of the page's own `color-scheme`. */
function pageTheme(): Theme {
  const scheme = getComputedStyle(document.documentElement).colorScheme;
  const dark = scheme.includes("dark");
  if (dark && scheme.includes("light")) return "system";
  return dark ? "dark" : "light";
}

function createRuntime(): Runtime {
  let current: Config = {};
  let settings = new Map<string, string>();
  /** The configuration of each area, by its id. */
  const areas = new Map<string, Config>();
  const listeners = new Set<() => void>();
  const configSheet = new CSSStyleSheet();
  configSheet.replaceSync(buildConfigCss(current));

  function apply() {
    configSheet.replaceSync(buildConfigCss(current, areas));
    for (const listener of listeners) listener();
  }

  return {
    version: VERSION,
    configSheet,
    configure(config, id) {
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
    },
    setTheme(theme) {
      if (!THEMES.includes(theme)) {
        console.warn(
          `Swell UI: unknown theme ${JSON.stringify(theme)}; it takes ${THEMES.join(", ")}`,
        );
        return;
      }
      current = { ...current, theme };
      apply();
    },
    getConfig(id) {
      if (id !== undefined) return structuredClone(areas.get(id) ?? {});
      const config = structuredClone(current);
      return { ...config, theme: config.theme ?? pageTheme() };
    },
    resolveSetting(node, name) {
      const key = `${node}.${name}`;
      return settings.get(key) ?? SETTINGS[key]?.default;
    },
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** The kit's defaults of every global token, on the page root. */
export const defaultsSheet = new CSSStyleSheet();
defaultsSheet.replaceSync(DEFAULTS_CSS);

const page = globalThis as typeof globalThis & { [RUNTIME]?: Runtime };
const first = page[RUNTIME];
const runtime = first ?? createRuntime();

if (first) {
  console.warn(
    `Swell UI ${VERSION} loaded on a page that already has Swell UI ${first.version}: it takes that copy's configuration. Load the kit once per page.`,
  );
  // This copy's defaults go first, so the first copy's defaults and configuration stay in force; they fill in only the tokens that copy lacks.
  document.adoptedStyleSheets = [defaultsSheet, ...document.adoptedStyleSheets];
} else {
  document.adoptedStyleSheets.push(defaultsSheet, runtime.configSheet);
  page[RUNTIME] = runtime;
}

export const {
  configSheet,
  configure,
  setTheme,
  getConfig,
  resolveSetting,
  onChange,
} = runtime;
