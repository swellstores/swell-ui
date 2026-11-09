import { addons } from "storybook/manager-api";
import { create } from "storybook/theming";

// The manager keeps following the system's light or dark setting, and names the kit.
addons.setConfig({
  theme: create({
    base: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
    brandTitle: "Swell UI",
  }),
});
