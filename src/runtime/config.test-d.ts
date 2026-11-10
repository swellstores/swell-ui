import { configure } from "./config.ts";
import type { Config } from "./tokens.generated.ts";

export const fromTokens: Config = {
  color: {
    background: { light: "#ffffff", dark: "#14171d" },
    foreground: { light: "#0e1117", dark: "#e8eaef" },
    accent: { light: "#0a7c4a", dark: "#3ecf8e" },
  },
  font: { family: "Inter", size: "15px" },
  control: { height: "40px" },
  field: { appearance: "filled", label: { position: "floating" } },
  components: {
    button: {
      border: { radius: "12px" },
      secondary: { appearance: "filled" },
    },
    text: { heading: { font: { size: "22px", weight: 700 } } },
  },
};

export const fieldInControl: Config = {
  control: {
    // @ts-expect-error: the look of fields is a group of its own
    field: { appearance: "filled" },
  },
};

export const withState: Config = {
  field: { hover: { color: { border: "#595b5f" } } },
  components: {
    radio: { checked: { color: { background: "#f1f4fe" } } },
  },
};

export const withTheme: Config = { theme: "system" };

export const unknownTheme: Config = {
  // @ts-expect-error: a theme the kit doesn't have
  theme: "auto",
};

export const atTokenNames: Config = {
  color: {
    accent: "#0a7c4a",
    secondary: { foreground: "#667085" },
  },
  control: { small: { height: "36px" } },
  font: {
    family: ["Inter", "sans-serif"],
    tracking: -0.01,
    leading: 1.6,
    caption: { size: "13px" },
  },
};

export const hostVariant: Config = {
  color: {
    promo: {
      background: "#ff5a00",
      foreground: "#ffffff",
      border: { light: "#ff5a00", dark: "#ff7a33" },
      accent: "#ff5a00",
    },
  },
};

export const underAServiceKey: Config = {
  control: {
    // @ts-expect-error: a size sits at its name, not under `size`
    size: { small: { height: "36px" } },
  },
};

export const unknownToken: Config = {
  components: {
    button: {
      // @ts-expect-error: an unknown token
      colour: {},
    },
  },
};

export const pillRadius: Config = {
  components: {
    badge: {
      // @ts-expect-error: badges are pills on every host
      border: { radius: "0px" },
    },
  },
};

export const badSetting: Config = {
  components: {
    button: {
      // @ts-expect-error: a setting value outside its values
      appearance: "ghost",
    },
  },
};

export const oneTheme: Config = {
  color: {
    // @ts-expect-error: a color with only one theme
    accent: { light: "#000000" },
  },
};

export const unknownVariant: Config = {
  components: {
    button: {
      // @ts-expect-error: a variant the kit doesn't have
      tertiary: {},
    },
  },
};

export const topLevelComponent: Config = {
  // @ts-expect-error: a component outside `components`
  button: {},
};

export const restoresTheDefaults = () => {
  configure();
  configure(null);
};
