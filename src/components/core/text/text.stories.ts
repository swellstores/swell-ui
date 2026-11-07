import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing } from "lit";
import { example, grid, section, sections } from "../../../stories/sections.ts";
import { tokensMarkdown } from "../../../stories/tokens.ts";
import "./text.ts";
import tokens from "./tokens.json";

interface Args {
  text: string;
  type: "" | "heading" | "subheading" | "caption";
  variant: "primary" | "secondary";
}

const meta: Meta<Args> = {
  title: "Core/Text",
  component: "swell-text",
  parameters: {
    docs: {
      description: {
        component: `Text: body text, a heading, a subheading or a caption.\n\n${tokensMarkdown(tokens)}`,
      },
    },
  },
};

export default meta;

type Story = StoryObj<Args>;

export const Playground: Story = {
  args: { text: "Delivery", type: "heading", variant: "primary" },
  argTypes: {
    type: {
      control: { type: "inline-radio", labels: { "": "body" } },
      options: ["", "heading", "subheading", "caption"],
    },
    variant: { control: "inline-radio", options: ["primary", "secondary"] },
  },
  render: ({ text, type, variant }) => html`
    <swell-text type=${type || nothing} variant=${variant}>${text}</swell-text>
  `,
};

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "Types",
        grid(
          example(
            "Heading",
            html`<swell-text type="heading">Delivery</swell-text>`,
          ),
          example(
            "Subheading",
            html`<swell-text type="subheading">Shipping address</swell-text>`,
          ),
          example(
            "Body",
            html`<swell-text>Free shipping on orders over $50.</swell-text>`,
          ),
          example(
            "Caption",
            html`<swell-text type="caption"
              >Taxes are calculated at checkout.</swell-text
            >`,
          ),
        ),
      ),
      section(
        "Variants",
        grid(
          example(
            "Body · secondary",
            html`<swell-text variant="secondary"
              >Arrives in 3–5 business days.</swell-text
            >`,
          ),
          example(
            "Caption · secondary",
            html`<swell-text type="caption" variant="secondary"
              >Prices include VAT.</swell-text
            >`,
          ),
        ),
      ),
    ),
};
