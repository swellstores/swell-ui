import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import { configure, type Config } from "../index.ts";
import { example, grid, section, sections } from "../../../stories/sections.ts";
import "../button/button.ts";
import "../input/input.ts";
import "../link/link.ts";
import "../text/text.ts";
import "./ui.ts";

interface Args {
  background: string;
  foreground: string;
  accent: string;
  border: string;
  quiet: string;
}

const meta: Meta<Args> = {
  title: "Core/UI",
  component: "swell-ui",
};

export default meta;

type Story = StoryObj<Args>;

/** The host's own box around the area's content: it reads the area's tokens like the components do. */
const panel = (content: unknown) =>
  html`<div
    style="display: grid; gap: 12px; width: 280px; padding: 20px; border-radius: 12px; background: var(--swell-color-background); color: var(--swell-color-foreground)"
  >
    ${content}
  </div>`;

const content = html`
  <swell-text type="subheading">Order summary</swell-text>
  <swell-input label="Discount code" hint="One code per order"></swell-input>
  <swell-button variant="secondary" type="button">Apply</swell-button>
  <swell-link href="#">Return policy</swell-link>
`;

/** Registers `config` as area `id` and draws the area. */
const area = (id: string, config: Config) => {
  configure(config, id);
  return html`<swell-ui config=${id}>${panel(content)}</swell-ui>`;
};

const SUMMARY: Config = {
  color: {
    background: "#ffd25e",
    foreground: "#2b2118",
    accent: "#2b2118",
    border: "#c79a2b",
    variant: { secondary: { background: "#ffe49a", foreground: "#5e4a2c" } },
  },
  field: { color: { border: "#8a6a2c" } },
};

export const Playground: Story = {
  args: {
    background: "#ffd25e",
    foreground: "#2b2118",
    accent: "#2b2118",
    border: "#8a6a2c",
    quiet: "#5e4a2c",
  },
  argTypes: {
    background: { control: "color", description: "`color.background`" },
    foreground: { control: "color", description: "`color.foreground`" },
    accent: { control: "color", description: "`color.accent`" },
    border: {
      control: "color",
      description: "`color.border` and `field.color.border`",
    },
    quiet: {
      control: "color",
      description: "`color.secondary.foreground`: hints and resting labels",
    },
  },
  render: ({ background, foreground, accent, border, quiet }) =>
    area("playground", {
      color: {
        background,
        foreground,
        accent,
        border,
        variant: { secondary: { foreground: quiet } },
      },
      field: { color: { border } },
    }),
};

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "An area with colors of its own",
        grid(
          example("The page", panel(content)),
          example("An area", area("overview", SUMMARY)),
        ),
        "configure(config, id) registers the area's values; inside <swell-ui config=\"id\"> the components and the host's own markup take them, and every value the area leaves out comes from the page.",
      ),
      section(
        "A light area on a dark page",
        grid(
          example("theme: light", area("overview-light", { theme: "light" })),
        ),
        "An area's theme sets its color scheme: in the dark theme this area stays light.",
      ),
    ),
};
