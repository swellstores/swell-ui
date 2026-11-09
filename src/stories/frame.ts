import type { Config } from "../components/core/index.ts";
import { BRANDS } from "./brands.ts";

export interface FrameGlobals {
  theme?: string;
  brand?: string;
  direction?: string;
}

export interface FrameParameters {
  swellConfig?: Config;
  /** The one theme a story draws while the toolbar shows both, such as a story with an open popup: only one popup opens at a time. */
  swellTheme?: "light" | "dark";
}

export interface Frame {
  themes: ("light" | "dark")[];
  dir: "ltr" | "rtl";
  config: Config;
}

type Plain = Record<string, unknown>;

const isPlain = (value: unknown): value is Plain =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Lays `over` on `under`: objects merge key by key, any other value of `over` replaces. */
function merge(under: Plain, over: Plain): Plain {
  const result: Plain = { ...under };
  for (const [key, value] of Object.entries(over)) {
    const base = result[key];
    result[key] = isPlain(base) && isPlain(value) ? merge(base, value) : value;
  }
  return result;
}

/**
 * Keeps a click on a link of a story in the story. Storybook opens the preview's links in its own window, which leaves the story
 * and the sidebar; the links of a story are examples.
 */
export function stayInStory(event: Event): void {
  const link = event
    .composedPath()
    .some(
      (node) => node instanceof HTMLAnchorElement && node.hasAttribute("href"),
    );
  if (link) event.preventDefault();
}

/** What a story frame shows for the toolbar's choices and the story's own configuration. */
export function frameSettings(
  globals: FrameGlobals,
  parameters: FrameParameters,
): Frame {
  const themes: Frame["themes"] =
    globals.theme === "light" || globals.theme === "dark"
      ? [globals.theme]
      : parameters.swellTheme
        ? [parameters.swellTheme]
        : ["light", "dark"];
  const brand = BRANDS[globals.brand ?? "default"] ?? BRANDS.default ?? {};
  return {
    themes,
    dir: globals.direction === "rtl" ? "rtl" : "ltr",
    config: merge(brand as Plain, (parameters.swellConfig ?? {}) as Plain),
  };
}
