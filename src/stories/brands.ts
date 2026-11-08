import type { Config } from "../components/core/index.ts";

/**
 * The brands the Storybook toolbar offers: each is a configuration passed to `configure()`.
 * `kindred` is the main theme of the checkout prototype: what it has beyond the kit's defaults.
 * The prototype has no dark kindred, so its dark values are the kit's dark defaults.
 */
export const BRANDS: Record<string, Config> = {
  default: {},
  kindred: {
    color: {
      variant: {
        secondary: { background: { light: "#f1f3f6", dark: "#1c1f25" } },
      },
    },
    components: {
      button: {
        border: { radius: "10px" },
        variant: {
          secondary: {
            color: { border: { light: "#d3d8e1", dark: "#2b2e34" } },
          },
        },
      },
      radio: {
        border: { radius: "12px" },
        color: { border: { light: "#d3d8e1", dark: "#2b2e34" } },
      },
      link: {
        color: { accent: { light: "#2c55e0", dark: "#5b8cff" } },
        variant: {
          secondary: {
            color: { accent: { light: "#667085", dark: "#e8eaef" } },
          },
        },
      },
      badge: {
        variant: {
          secondary: {
            color: {
              background: { light: "#e4e7ec", dark: "#1c1f25" },
              foreground: { light: "#0e1117", dark: "#979a9f" },
            },
          },
        },
      },
      status: {
        color: {
          background: { light: "#f2f5ff", dark: "#1c1f25" },
          accent: { light: "rgb(58 102 245 / 28%)", dark: "#2b2e34" },
          foreground: { light: "#1f2a44", dark: "#e8eaef" },
        },
      },
    },
  },
};
