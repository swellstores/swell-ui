import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing } from "lit";
import {
  example,
  grid,
  section,
  sections,
  SIZE_CONTROL,
} from "../../../stories/sections.ts";
import "../checkbox/checkbox.ts";
import "../text/text.ts";
import "./card.ts";

interface Args {
  appearance: "" | "outline" | "filled";
  size: "xsmall" | "small" | "medium" | "large" | "xlarge";
}

const meta: Meta<Args> = {
  title: "Core/Card",
  component: "swell-card",
};

export default meta;

type Story = StoryObj<Args>;

const details = html`<div style="display: grid; gap: 4px">
  <swell-text type="eyebrow" variant="secondary">Ship to</swell-text>
  <swell-text>Anna Kowalski, 1450 Market St, San Francisco</swell-text>
</div>`;

export const Playground: Story = {
  args: { appearance: "", size: "medium" },
  argTypes: {
    appearance: {
      control: {
        type: "inline-radio",
        labels: { "": "outline (default)" },
      },
      options: ["", "filled"],
    },
    size: SIZE_CONTROL,
  },
  render: ({ appearance, size }) =>
    html`<swell-card
      appearance=${appearance || nothing}
      size=${size}
      style="width: 320px"
      >${details}</swell-card
    >`,
};

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "Appearances",
        grid(
          example(
            "Outline (default)",
            html`<swell-card style="width: 280px">${details}</swell-card>`,
          ),
          example(
            "Filled",
            html`<swell-card appearance="filled" style="width: 280px"
              ><swell-checkbox
                label="Save my information for a faster checkout"
              ></swell-checkbox
            ></swell-card>`,
          ),
        ),
        "An outline card has the background and a border; a filled one the quiet background. The padding follows the text of the size, and the host can set its own.",
      ),
    ),
};
