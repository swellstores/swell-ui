import type { Config } from "../components/core/index.ts";
import dashboard from "./dashboard.json" with { type: "json" };

/**
 * The brands the Storybook toolbar offers: each is a configuration passed to `configure()`.
 * `kindred` is the main theme of the checkout prototype: what it has beyond the kit's defaults.
 * The prototype has no dark kindred, so its dark values are the kit's dark defaults.
 * `dashboard` draws the kit as the Swell dashboard does, from its configuration there, `client/src/shared/ui-kit-config.js` in swell-admin.
 */
export const BRANDS: Record<string, Config> = {
  default: {},
  kindred: {
    color: {
      secondary: {
        background: { light: "#f1f3f6", dark: "#1c1f25" },
        border: { light: "#d3d8e1", dark: "#2b2e34" },
        accent: { light: "#646e83", dark: "#979a9f" },
      },
    },
    components: {
      button: { border: { radius: "10px" } },
      radio: {
        border: { radius: "12px" },
        color: { border: { light: "#d3d8e1", dark: "#2b2e34" } },
      },
      link: {
        color: { accent: { light: "#2c55e0", dark: "#5b8cff" } },
      },
      status: {
        color: {
          background: { light: "#f2f5ff", dark: "#1c1f25" },
          border: { light: "rgb(58 102 245 / 28%)", dark: "#2b2e34" },
          foreground: { light: "#1f2a44", dark: "#e8eaef" },
        },
      },
    },
  },
  dashboard: dashboard as Config,
};
