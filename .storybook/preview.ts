import type { Decorator, Preview } from "@storybook/web-components-vite";
import { html } from "lit";
import "../src/components/core/index.ts";
import "./preview.css";

/** Shows every story in the light and the dark theme, side by side. */
const withThemes: Decorator = (story) => html`
  <div class="themes">
    <div class="theme" style="color-scheme: light">${story()}</div>
    <div class="theme" style="color-scheme: dark">${story()}</div>
  </div>
`;

const preview: Preview = {
  decorators: [withThemes],
  parameters: {
    layout: "fullscreen",
    a11y: { test: "error" },
  },
};

export default preview;
