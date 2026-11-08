import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import { example, grid, section, sections } from "../../../stories/sections.ts";
import "./divider.ts";

interface Args {
  label: string;
}

const meta: Meta<Args> = {
  title: "Core/Divider",
  component: "swell-divider",
};

export default meta;

type Story = StoryObj<Args>;

const column = "width: 320px";

export const Playground: Story = {
  args: { label: "or pay another way" },
  render: ({ label }) =>
    html`<div style=${column}><swell-divider>${label}</swell-divider></div>`,
};

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "Dividers",
        grid(
          example(
            "A line",
            html`<div style=${column}><swell-divider></swell-divider></div>`,
          ),
          example(
            "With a label",
            html`<div style=${column}>
              <swell-divider>or pay another way</swell-divider>
            </div>`,
          ),
        ),
        "Without a label it is a separator for screen readers; with one, they read the label. The host sets the space around it.",
      ),
    ),
};
