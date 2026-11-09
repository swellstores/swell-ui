import { addons } from "storybook/manager-api";
import { create } from "storybook/theming";

// The manager takes the system's light or dark setting when it loads, as by default, and names the kit.
addons.setConfig({
  theme: create({
    base: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
    brandTitle: "Swell UI",
  }),
});
