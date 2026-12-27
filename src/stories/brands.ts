import type { Config } from "../components/core/index.ts";

/**
 * The brands the Storybook toolbar offers: each is a configuration passed to `configure()`.
 * `kindred` is the main theme of the checkout prototype: what it has beyond the kit's defaults.
 * The prototype has no dark kindred, so its dark values are the kit's dark defaults.
 * `dashboard` is how the Swell dashboard draws the kit.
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
  dashboard: {
    color: {
      background: { light: "#ffffff", dark: "#131417" },
      foreground: { light: "#0e1117", dark: "#e8eaef" },
      border: { light: "#e4e7ec", dark: "#2a2c32" },
      accent: { light: "#424fff", dark: "#7480ff" },
      danger: { light: "#d7373d", dark: "#f2555a" },
      success: { light: "#12945e", dark: "#3ecf8e" },
      warning: { light: "#b9700a", dark: "#f0aa3c" },
      muted: { light: "#6a7282", dark: "#979ca8" },
      secondary: {
        background: { light: "#f2f4f7", dark: "#1c1e21" },
        foreground: { light: "#0e1117", dark: "#e8eaef" },
        border: { light: "#d3d8e1", dark: "#3a3d45" },
        shadow: "transparent",
        hover: {
          background: { light: "#f5f6f8", dark: "#232529" },
          accent: { light: "#0e1117", dark: "#e8eaef" },
        },
      },
      destructive: {
        background: { light: "#f2f4f7", dark: "#1c1e21" },
        foreground: { light: "#d7373d", dark: "#f2555a" },
        border: { light: "#d3d8e1", dark: "#3a3d45" },
        accent: { light: "#d7373d", dark: "#f2555a" },
        shadow: "transparent",
        hover: {
          background: {
            light: "color-mix(in srgb, #f2f4f7, #0e1117 5%)",
            dark: "color-mix(in srgb, #1c1e21, #e8eaef 5%)",
          },
        },
      },
    },
    font: {
      family:
        "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Helvetica, Arial, sans-serif",
      size: "13px",
      medium: { weight: 500 },
      heading: { weight: 600 },
    },
    border: {
      radius: "6px",
      xsmall: { radius: "4px" },
      small: { radius: "4px" },
      strong: { width: "1px" },
    },
    focus: { color: { light: "#424fff", dark: "#7480ff" } },
    control: {
      height: "34px",
      font: { size: "13px" },
      xsmall: { height: "26px", font: { size: "12.5px" } },
      small: { height: "26px", font: { size: "12.5px" } },
      large: { height: "40px", font: { size: "14px" } },
      xlarge: { height: "40px", font: { size: "14px" } },
    },
    field: {
      padding: "10px",
      xsmall: { padding: "9px" },
      small: { padding: "9px" },
      color: { border: { light: "#d3d8e1", dark: "#3a3d45" } },
      hover: { color: { border: { light: "#d3d8e1", dark: "#3a3d45" } } },
      focus: {
        color: {
          ring: {
            light: "rgba(66, 79, 255, 0.1)",
            dark: "rgba(116, 128, 255, 0.14)",
          },
        },
      },
      invalid: { focus: "focus", color: { ring: "transparent" } },
      disabled: {
        opacity: 1,
        color: {
          background: { light: "#f2f4f7", dark: "#1c1e21" },
          foreground: { light: "#444b59", dark: "#b0b5c0" },
        },
      },
      error: { font: { weight: 400 } },
      label: {
        position: "above",
        gap: "8px",
        font: { weight: 500 },
        color: { foreground: { light: "#444b59", dark: "#b0b5c0" } },
      },
      outline: { color: { background: { light: "#ffffff", dark: "#0a0b0e" } } },
    },
    overlay: {
      border: { radius: "8px" },
      color: {
        background: { light: "#ffffff", dark: "#0a0b0e" },
        border: { light: "#d3d8e1", dark: "#3a3d45" },
        shadow: { light: "rgba(16, 24, 40, 0.25)", dark: "rgba(0, 0, 0, 0.7)" },
      },
      shadow: "0 24px 64px -16px",
      offset: "4px",
      height: "360px",
    },
    components: {
      badge: {
        appearance: "filled",
        filled: { border: "solid" },
        height: "21px",
        padding: "8px",
        font: { size: "11.5px", weight: 500 },
        color: {
          background: { light: "#f2f4f7", dark: "#1c1e21" },
          foreground: { light: "#444b59", dark: "#b0b5c0" },
          border: { light: "#e4e7ec", dark: "#2a2c32" },
        },
        success: {
          color: {
            background: {
              light: "rgba(18, 148, 94, 0.1)",
              dark: "rgba(62, 207, 142, 0.13)",
            },
            foreground: { light: "#12945e", dark: "#3ecf8e" },
            border: "transparent",
          },
        },
        warning: {
          color: {
            background: {
              light: "rgba(214, 140, 20, 0.12)",
              dark: "rgba(240, 170, 60, 0.14)",
            },
            foreground: { light: "#b9700a", dark: "#f0aa3c" },
            border: "transparent",
          },
        },
        danger: {
          color: {
            background: {
              light: "rgba(215, 55, 61, 0.1)",
              dark: "rgba(242, 85, 90, 0.13)",
            },
            foreground: { light: "#d7373d", dark: "#f2555a" },
            border: "transparent",
          },
        },
      },
      button: {
        secondary: {
          appearance: "filled",
          color: { accent: { light: "#0e1117", dark: "#e8eaef" } },
          hover: {
            color: {
              background: {
                light: "color-mix(in srgb, #f2f4f7, #0e1117 5%)",
                dark: "color-mix(in srgb, #1c1e21, #e8eaef 5%)",
              },
            },
          },
        },
        outline: { hover: "fill" },
        press: "sink",
        large: { padding: "18px" },
        xlarge: { padding: "18px" },
        height: "32px",
        font: { size: "13px", weight: 500 },
        color: { foreground: "#ffffff", shadow: "transparent" },
        shadow: "0 0",
        hover: {
          shadow: "0 0",
          offset: "0px",
          color: {
            background: { light: "#2f39e0", dark: "#9aa1ff" },
            border: { light: "#2f39e0", dark: "#9aa1ff" },
          },
        },
      },
      card: { border: { radius: "8px" }, padding: { inline: "18px" } },
      chip: {
        height: "28px",
        font: { size: "12.5px", weight: 400, tracking: 0 },
        color: {
          background: "transparent",
          foreground: { light: "#444b59", dark: "#b0b5c0" },
          border: { light: "#d3d8e1", dark: "#3a3d45" },
        },
      },
      radio: {
        circle: { growth: "2px" },
        label: { gap: "12.7px" },
        gap: "7.5px",
        color: {
          background: { light: "#ffffff", dark: "#131417" },
          foreground: "#ffffff",
          shadow: "rgba(0, 0, 0, 0.25)",
        },
        checked: {
          color: {
            background: {
              light: "rgba(66, 79, 255, 0.1)",
              dark: "rgba(116, 128, 255, 0.14)",
            },
          },
        },
        shadow: "0 1px 2px",
        segmented: {
          width: "fit",
          border: { radius: "4px" },
          track: { growth: "2px" },
          font: { weight: 500 },
          color: {
            border: { light: "#e4e7ec", dark: "#2a2c32" },
            ring: { light: "#e4e7ec", dark: "#2a2c32" },
            foreground: { light: "#444b59", dark: "#b0b5c0" },
          },
        },
      },
      checkbox: {
        gap: "10px",
        label: {
          font: { weight: 500 },
          color: { foreground: { light: "#444b59", dark: "#b0b5c0" } },
        },
        color: { foreground: "#ffffff" },
      },
      select: {
        list: { appearance: "menu" },
        chevron: { color: { accent: { light: "#444b59", dark: "#b0b5c0" } } },
      },
      switch: {
        gap: "10px",
        label: {
          font: { weight: 500 },
          color: { foreground: { light: "#444b59", dark: "#b0b5c0" } },
        },
        shadow: "0 1px 2px",
        color: { foreground: "#ffffff", shadow: "rgba(0, 0, 0, 0.3)" },
      },
      tabs: {
        height: "36px",
        padding: "12px",
        gap: "2px",
        indicator: { inset: "6px" },
        font: { weight: 500 },
      },
      text: { subheading: { font: { size: "15.5px" } } },
      dialog: {
        padding: "18px",
        backdrop: {
          color: {
            background: {
              light: "rgba(15, 18, 25, 0.38)",
              dark: "rgba(5, 6, 9, 0.62)",
            },
          },
        },
      },
    },
  },
};
