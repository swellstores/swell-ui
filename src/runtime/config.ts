import {
  buildConfigCss,
  flatten,
  REDUCED_MOTION,
  THEMES,
  type Flattened,
} from "./sheet.ts";
import { aimTheme, cleanTheme } from "./theme-css.ts";
import {
  DEFAULTS_CSS,
  SETTINGS,
  type Config,
  type Theme,
} from "./tokens.generated.ts";

/**
 * The configuration of a page: one per document, held by whichever copy of the kit loaded first.
 * Within a major version its members keep their names and meaning, and a minor version only adds members (ARCHITECTURE.md → Versioning).
 */
interface Runtime {
  version: string;
  configSheet: CSSStyleSheet;
  configure: (config?: Config | null, id?: string) => void;
  setTheme: (theme: Theme) => void;
  getConfig: (id?: string) => Config;
  resolveSetting: (node: string, name: string) => string | undefined;
  onChange: (listener: () => void) => () => void;
  /** The host's own variants in the page's and the areas' configurations; a first copy older than this member lacks it. */
  variants?: () => readonly string[];
  /** The theme's CSS, last in every root that holds the kit's elements; a first copy older than this member lacks it. */
  themeSheet?: CSSStyleSheet;
}

const RUNTIME = Symbol.for("swell-ui.runtime");

/** This copy's release, which the build writes in; a file served untransformed reports `development`. */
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
  let current = flatten(undefined);
  /** The configuration of each area, by its id. */
  const areas = new Map<string, Flattened>();
  const listeners = new Set<() => void>();
  const configSheet = new CSSStyleSheet();
  configSheet.replaceSync(buildConfigCss(current));
  // Forced colors are the person's own.
  const themeSheet = new CSSStyleSheet({ media: "(forced-colors: none)" });

  function apply() {
    configSheet.replaceSync(buildConfigCss(current, areas));
    // Cleaned again where it's used: what the page shows is what was checked, not a text made from it.
    try {
      themeSheet.replaceSync(current.config.css ?? "");
      cleanTheme(themeSheet);
      aimTheme(themeSheet);
    } catch (error) {
      themeSheet.replaceSync("");
      console.warn("Swell UI: css doesn't apply", error);
    }
    for (const listener of listeners) listener();
  }

  return {
    version: VERSION,
    configSheet,
    themeSheet,
    configure(config, id) {
      if (id !== undefined && (typeof id !== "string" || !id)) {
        console.warn(
          `Swell UI: an area's id is a non-empty string, not ${JSON.stringify(id)}`,
        );
        return;
      }
      const flattened = flatten(config, id);
      for (const warning of flattened.warnings) console.warn(warning);
      if (id === undefined) current = flattened;
      else if (config === undefined || config === null) areas.delete(id);
      else areas.set(id, flattened);
      apply();
    },
    setTheme(theme) {
      if (!THEMES.includes(theme)) {
        console.warn(
          `Swell UI: unknown theme ${JSON.stringify(theme)}; it takes ${THEMES.join(", ")}`,
        );
        return;
      }
      current = { ...current, theme, config: { ...current.config, theme } };
      apply();
    },
    getConfig(id) {
      if (id !== undefined) return structuredClone(areas.get(id)?.config ?? {});
      const config = structuredClone(current.config);
      return { ...config, theme: config.theme ?? pageTheme() };
    },
    resolveSetting(node, name) {
      const key = `${node}.${name}`;
      return current.settings.get(key) ?? SETTINGS[key]?.default;
    },
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    variants() {
      return [
        ...new Set(
          [current, ...areas.values()].flatMap((each) => each.variants),
        ),
      ];
    },
  };
}

/** The kit's defaults of every global token, on the page root; under reduced motion, every duration this copy knows is zero. */
export const defaultsSheet = new CSSStyleSheet();
defaultsSheet.replaceSync(`${DEFAULTS_CSS}\n${REDUCED_MOTION}`);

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

// A hot update in development replaces this module: the old one leaves the page, so the new one holds the configuration again.
import.meta.hot?.dispose(() => {
  document.adoptedStyleSheets = document.adoptedStyleSheets.filter(
    (sheet) =>
      sheet !== defaultsSheet && (first || sheet !== runtime.configSheet),
  );
  if (!first) delete page[RUNTIME];
});

/** The release whose configuration holds the page: this copy's, or the first copy's when the kit loaded twice. */
export const version = runtime.version;

/** The host's values and theme, on the page root after the defaults, and each area's on its `<swell-ui>`. */
export const configSheet = runtime.configSheet;

/** The theme's CSS on the kit's elements. */
export const themeSheet = runtime.themeSheet;

/**
 * Replaces the page's configuration, its theme included; with no configuration, restores the defaults. The configurations of areas stay.
 * With `id`, replaces the configuration of that area instead: its tokens and theme apply inside every `<swell-ui config="id">`, and no configuration removes it.
 */
export const configure = runtime.configure;

/** Chooses the light theme, the dark one, or the system setting, and keeps the rest of the configuration. */
export const setTheme = runtime.setTheme;

/** A copy of the page's applied configuration with the theme in effect; with `id`, a copy of that area's own configuration. */
export const getConfig = runtime.getConfig;

/** The host's own variants, the palettes its configurations add to `color`. */
export const hostVariants = (): readonly string[] => runtime.variants?.() ?? [];

/** Calls `listener` after every `configure`, the page's or an area's, and every `setTheme`; returns the function that unsubscribes it. */
export const onChange = runtime.onChange;

/**
 * The value of setting `name` on `node`: the host's, else the kit's default; `undefined` when the node has none.
 * A setting the first copy doesn't know takes this copy's default.
 */
export function resolveSetting(node: string, name: string): string | undefined {
  return (
    runtime.resolveSetting(node, name) ?? SETTINGS[`${node}.${name}`]?.default
  );
}
