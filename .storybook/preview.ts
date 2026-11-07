import {
  setCustomElementsManifest,
  type Decorator,
  type Preview,
} from "@storybook/web-components-vite";
import { html } from "lit";
import manifest from "../custom-elements.json";
import { configure } from "../src/components/core/index.ts";
import { BRANDS } from "../src/stories/brands.ts";
import { componentDocs } from "../src/stories/docs.ts";
import { frameSettings } from "../src/stories/frame.ts";
import { publicManifest } from "../src/stories/manifest.ts";
import "./preview.css";

setCustomElementsManifest(publicManifest(manifest));

/** Every component's token file, by path, for the tokens table of its Docs page. */
const TOKEN_FILES = import.meta.glob<object>(
  "../src/components/*/*/tokens.json",
  { eager: true, import: "default" },
);

/** Applies the toolbar's theme, brand and direction and the story's own configuration on every render, so nothing leaks into the next story. */
const withFrame: Decorator = (story, context) => {
  const frame = frameSettings(context.globals, context.parameters);
  configure(frame.config);
  return html`
    <div
      class="themes ${context.viewMode === "docs" ? "in-docs" : ""}"
      dir=${frame.dir}
    >
      ${frame.themes.map(
        (theme) =>
          html`<div class="theme" style="color-scheme: ${theme}">
            ${story()}
          </div>`,
      )}
    </div>
  `;
};

const preview: Preview = {
  decorators: [withFrame],
  tags: ["autodocs"],
  globalTypes: {
    theme: {
      description: "Theme",
      toolbar: {
        title: "Theme",
        icon: "contrast",
        dynamicTitle: true,
        items: [
          { value: "both", title: "Light and dark" },
          { value: "light", title: "Light" },
          { value: "dark", title: "Dark" },
        ],
      },
    },
    brand: {
      description: "Brand configuration",
      toolbar: {
        title: "Brand",
        icon: "paintbrush",
        dynamicTitle: true,
        items: Object.keys(BRANDS).map((value) => ({
          value,
          title: value.charAt(0).toUpperCase() + value.slice(1),
        })),
      },
    },
    direction: {
      description: "Text direction",
      toolbar: {
        title: "Direction",
        icon: "transfer",
        dynamicTitle: true,
        items: [
          { value: "ltr", title: "Left to right" },
          { value: "rtl", title: "Right to left" },
        ],
      },
    },
  },
  initialGlobals: { theme: "both", brand: "default", direction: "ltr" },
  parameters: {
    layout: "fullscreen",
    docs: {
      extractComponentDescription: (component: unknown) =>
        typeof component === "string"
          ? componentDocs(component, manifest, TOKEN_FILES)
          : null,
    },
    a11y: { test: "error" },
    options: {
      storySort: {
        order: [
          "Introduction",
          "Foundations",
          ["Colors", "Typography", "Controls", "Motion"],
          "Core",
        ],
      },
    },
  },
};

export default preview;
