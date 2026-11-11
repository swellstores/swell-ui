import {
  configure,
  getConfig,
  onChange,
  setTheme,
} from "../../runtime/index.ts";
import { version } from "../../runtime/config.ts";
import { createLoader, servedByPlatform } from "../../runtime/loader.ts";
import { ELEMENTS } from "../elements.ts";

/** The first copy of the kit on a page loads the elements; a later copy, such as the fresh module map below, shares them. */
const first = !globalThis.SwellUI;

const loader = createLoader(
  ELEMENTS,
  first
    ? {
        // A page left open across a deploy asks for chunks the deploy removed: a fresh copy of the entry the platform serves names the new ones.
        // A host's bundle that holds the kit has a URL of its own, and a fresh copy of it would run the host again.
        refresh: servedByPlatform(import.meta.url)
          ? () =>
              import(
                /* @vite-ignore */ `${import.meta.url}?${Date.now()}`
              ) as Promise<typeof import("./index.ts")>
          : undefined,
      }
    : undefined,
);

/** Loads the elements of a root (a document, a shadow root or an element), and those added to it later, or the elements of a list of tags; resolves when they are defined. */
export const load = loader.load;
/** Resolves when the tags, or the kit's tags undefined in the document now, are defined. */
export const ready = loader.ready;

export { configure, getConfig, onChange, setTheme, version };
export type { Color, Config, Theme } from "../../runtime/index.ts";
export type { Root } from "../../runtime/loader.ts";

declare global {
  /** The kit's functions for inline scripts and pages without a bundler. */
  var SwellUI: {
    configure: typeof configure;
    setTheme: typeof setTheme;
    getConfig: typeof getConfig;
    onChange: typeof onChange;
    version: string;
    load: typeof load;
    ready: typeof ready;
  };
}

// The first copy of the kit on a page keeps the global; a later copy shares its runtime anyway.
globalThis.SwellUI ??= {
  configure,
  setTheme,
  getConfig,
  onChange,
  version,
  load,
  ready,
};
if (first) void load(document).catch(() => {});
