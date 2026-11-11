import "./badge/badge.ts";
import "./button/button.ts";
import "./card/card.ts";
import "./checkbox/checkbox.ts";
import "./chip/chip.ts";
import "./disclosure/disclosure.ts";
import "./divider/divider.ts";
import "./input/input.ts";
import "./link/link.ts";
import "./lookup/lookup-list.ts";
import "./lookup/lookup-option.ts";
import "./lookup/lookup.ts";
import "./popover/popover.ts";
import "./quantity/quantity.ts";
import "./radio/radio-option.ts";
import "./radio/radio.ts";
import "./select/select-option.ts";
import "./select/select.ts";
import "./skeleton/skeleton.ts";
import "./status/status.ts";
import "./tabs/tab.ts";
import "./tabs/tabs.ts";
import "./text/text.ts";
import "./textarea/textarea.ts";
import "./thumbnail/thumbnail.ts";
import "./ui/ui.ts";

import {
  configure,
  getConfig,
  onChange,
  setTheme,
} from "../../runtime/index.ts";
import { version } from "../../runtime/config.ts";

export { configure, getConfig, onChange, setTheme, version };
export type { Color, Config, Theme } from "../../runtime/index.ts";

declare global {
  /** The kit's functions for inline scripts and pages without a bundler. */
  var SwellUI: {
    configure: typeof configure;
    setTheme: typeof setTheme;
    getConfig: typeof getConfig;
    onChange: typeof onChange;
    version: string;
  };
}

// The first copy of the kit on a page keeps the global; a later copy shares its runtime anyway.
globalThis.SwellUI ??= { configure, setTheme, getConfig, onChange, version };
