import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing } from "lit";
import {
  example,
  section,
  sections,
  SIZE_CONTROL,
  stack,
} from "../../../stories/sections.ts";
import "../card/card.ts";
import "../input/input.ts";
import "../link/link.ts";
import "../text/text.ts";
import "./tab.ts";
import "./tabs.ts";

interface Args {
  appearance: "" | "underline" | "segmented" | "steps";
  size: "xsmall" | "small" | "medium" | "large" | "xlarge";
  orientation: "horizontal" | "vertical";
  value: string;
}

const meta: Meta<Args> = {
  title: "Core/Tabs",
  component: "swell-tabs",
};

export default meta;

type Story = StoryObj<Args>;

const column = "width: 360px";

const account = html`
  <swell-tab value="in" label="Sign in">
    <swell-input label="Email" type="email"></swell-input>
  </swell-tab>
  <swell-tab value="up" label="Create account">
    <swell-input label="Password" type="password"></swell-input>
  </swell-tab>
`;

const checkout = html`
  <swell-tab value="contact" label="Contact" done>
    <swell-text>anna@example.com</swell-text>
  </swell-tab>
  <swell-tab value="delivery" label="Delivery">
    <swell-input label="Address"></swell-input>
  </swell-tab>
  <swell-tab value="payment" label="Payment" disabled>
    <swell-text>Card, PayPal or Klarna.</swell-text>
  </swell-tab>
`;

export const Playground: Story = {
  args: {
    appearance: "",
    size: "medium",
    orientation: "horizontal",
    value: "",
  },
  argTypes: {
    appearance: {
      control: {
        type: "inline-radio",
        labels: { "": "underline (default)" },
      },
      options: ["", "segmented", "steps"],
    },
    size: SIZE_CONTROL,
    orientation: {
      control: {
        type: "inline-radio",
        labels: { horizontal: "horizontal (default)" },
      },
      options: ["horizontal", "vertical"],
      description: "Vertical draws steps only.",
      if: { arg: "appearance", eq: "steps" },
    },
    value: { description: "The value of the chosen tab: `in` or `up`." },
  },
  render: ({ appearance, size, orientation, value }) =>
    html`<swell-tabs
      aria-label="Account"
      appearance=${appearance || nothing}
      orientation=${orientation}
      size=${size}
      value=${value || nothing}
      style=${column}
      >${account}</swell-tabs
    >`,
};

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "Appearances",
        stack(
          example(
            "Underline (default)",
            html`<swell-tabs aria-label="Account" style=${column}
              >${account}</swell-tabs
            >`,
          ),
          example(
            "Segmented",
            html`<swell-tabs
              aria-label="Account"
              appearance="segmented"
              style=${column}
              >${account}</swell-tabs
            >`,
          ),
          example(
            "Steps",
            html`<swell-tabs
              aria-label="Checkout"
              appearance="steps"
              done-label="Completed"
              value="delivery"
              style="width: 420px"
              >${checkout}</swell-tabs
            >`,
          ),
        ),
        "Underlined and segmented tabs are chosen as the arrows move; steps with Enter or Space. A done step shows a check and fills the line to the next one; a disabled step can't be chosen yet.",
      ),
      section(
        "Vertical steps",
        stack(
          example(
            "A checkout",
            html`<swell-tabs
              aria-label="Checkout"
              appearance="steps"
              done-label="Completed"
              orientation="vertical"
              value="delivery"
              style="width: 420px"
            >
              <swell-tab value="contact" label="Contact" done>
                <swell-text slot="summary">anna@example.com</swell-text>
                <swell-link slot="end" appearance="plain">Change</swell-link>
                <swell-input label="Email" type="email"></swell-input>
              </swell-tab>
              <swell-tab value="delivery" label="Delivery">
                <swell-input label="Address"></swell-input>
              </swell-tab>
              <swell-tab value="payment" label="Payment" disabled>
                <swell-card slot="summary" appearance="filled"
                  ><swell-text variant="secondary"
                    >Card, PayPal or Klarna</swell-text
                  ></swell-card
                >
                <swell-input label="Card number"></swell-input>
              </swell-tab>
            </swell-tabs>`,
          ),
        ),
        "Each step is a heading with a button that opens it; a closed step shows its summary, and the end slot holds the host's action beside the heading, such as Change.",
      ),
    ),
};
