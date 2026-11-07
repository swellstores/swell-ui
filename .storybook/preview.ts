import type { Decorator, Preview } from "@storybook/web-components-vite";
import { html } from "lit";
import { configure, type Config } from "../src/components/core/index.ts";
import "./preview.css";

/** Shows every story in the light and the dark theme, side by side. */
const withThemes: Decorator = (story) => html`
  <div class="themes">
    <div class="theme" style="color-scheme: light">${story()}</div>
    <div class="theme" style="color-scheme: dark">${story()}</div>
  </div>
`;

/** Applies the story's `swellConfig` parameter, so a configured story doesn't leak into the next one. */
const withConfig: Decorator = (story, context) => {
  configure((context.parameters.swellConfig as Config | undefined) ?? {});
  return story();
};

const preview: Preview = {
  decorators: [withThemes, withConfig],
  parameters: {
    layout: "fullscreen",
    a11y: { test: "error" },
  },
};

export default preview;
