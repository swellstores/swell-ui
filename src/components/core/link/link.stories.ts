import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import { example, grid, section, sections } from "../../../stories/sections.ts";
import { tokensMarkdown } from "../../../stories/tokens.ts";
import "../text/text.ts";
import "./link.ts";
import tokens from "./tokens.json";

interface Args {
  text: string;
  href: string;
  variant: "primary" | "secondary";
}

const meta: Meta<Args> = {
  title: "Core/Link",
  component: "swell-link",
  parameters: {
    docs: {
      description: {
        component: `A link. Its anchor lives in the shadow root and takes the focus for the element.\n\n${tokensMarkdown(tokens)}`,
      },
    },
  },
};

export default meta;

type Story = StoryObj<Args>;

export const Playground: Story = {
  args: { text: "Edit", href: "#", variant: "primary" },
  argTypes: {
    variant: { control: "inline-radio", options: ["primary", "secondary"] },
  },
  render: ({ text, href, variant }) =>
    html`<swell-link href=${href} variant=${variant}>${text}</swell-link>`,
};

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "Variants",
        grid(
          example(
            "Primary · in a sentence",
            html`<swell-text
              >By placing the order you accept the
              <swell-link href="#">terms of sale</swell-link>.</swell-text
            >`,
          ),
          example(
            "Secondary · beside text",
            html`<swell-text>
              Ada Lovelace, 12 St James's Square, London
              <swell-link href="#" variant="secondary">Edit</swell-link>
            </swell-text>`,
          ),
          example(
            "Secondary · in secondary text",
            html`<swell-text variant="secondary">
              Questions?
              <swell-link href="#" variant="secondary"
                >Contact the store</swell-link
              >
            </swell-text>`,
          ),
        ),
      ),
    ),
};
