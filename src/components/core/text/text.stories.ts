import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing } from "lit";
import "./text.ts";

interface Args {
  text: string;
  type: "" | "heading" | "subheading" | "caption";
  variant: "primary" | "secondary";
}

const meta: Meta<Args> = {
  title: "Core/Text",
  component: "swell-text",
  args: { text: "Delivery", type: "heading", variant: "primary" },
  argTypes: {
    type: {
      control: { type: "inline-radio", labels: { "": "body" } },
      options: ["", "heading", "subheading", "caption"],
    },
    variant: { control: "inline-radio", options: ["primary", "secondary"] },
  },
};

export default meta;

type Story = StoryObj<Args>;

export const Playground: Story = {
  render: ({ text, type, variant }) => html`
    <swell-text type=${type || nothing} variant=${variant}>${text}</swell-text>
  `,
};

export const Overview: Story = {
  render: () => html`
    <div style="display: grid; gap: 8px">
      <swell-text type="heading">Delivery</swell-text>
      <swell-text type="subheading">Shipping address</swell-text>
      <swell-text>Free shipping on orders over $50.</swell-text>
      <swell-text variant="secondary">Arrives in 3–5 business days.</swell-text>
      <swell-text type="caption">Taxes are calculated at checkout.</swell-text>
      <swell-text type="caption" variant="secondary"
        >Prices include VAT.</swell-text
      >
    </div>
  `,
};
