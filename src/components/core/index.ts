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

export { configure, getConfig, setTheme } from "../../runtime/index.ts";
export type { Color, Config, Theme } from "../../runtime/index.ts";

/** The exact release of the kit on the page. */
export const version: string = __SWELL_UI_VERSION__;
