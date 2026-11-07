import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing } from "lit";
import { example, grid, section, sections } from "../../../stories/sections.ts";
import { tokensMarkdown } from "../../../stories/tokens.ts";
import "./button.ts";
import tokens from "./tokens.json";

interface Args {
  label: string;
  variant: "primary" | "secondary";
  appearance: "" | "filled" | "outline" | "plain";
  size: "small" | "medium" | "large";
  disabled: boolean;
}

const meta: Meta<Args> = {
  title: "Core/Button",
  component: "swell-button",
  parameters: {
    docs: {
      description: {
        component: `A button. It submits or resets the form it belongs to, like a native button.\n\n${tokensMarkdown(tokens)}`,
      },
    },
  },
};

export default meta;

type Story = StoryObj<Args>;

export const Playground: Story = {
  args: {
    label: "Continue",
    variant: "primary",
    appearance: "",
    size: "medium",
    disabled: false,
  },
  argTypes: {
    variant: { control: "inline-radio", options: ["primary", "secondary"] },
    appearance: {
      control: { type: "inline-radio", labels: { "": "default" } },
      options: ["", "filled", "outline", "plain"],
    },
    size: { control: "inline-radio", options: ["small", "medium", "large"] },
  },
  render: ({ label, variant, appearance, size, disabled }) => html`
    <swell-button
      variant=${variant}
      appearance=${appearance || nothing}
      size=${size}
      ?disabled=${disabled}
    >
      ${label}
    </swell-button>
  `,
};

const VARIANTS = ["primary", "secondary"] as const;
const APPEARANCES = ["filled", "outline", "plain"] as const;
const SIZES = ["small", "medium", "large"] as const;

const name = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** An arrow after the label, decorative. */
const arrow = html`
  <svg
    aria-hidden="true"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path d="M5 12h14"></path>
    <path d="m12 5 7 7-7 7"></path>
  </svg>
`;

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "Variants and appearances",
        html`${VARIANTS.map((variant) =>
          grid(
            example(
              `${name(variant)} · default`,
              html`<swell-button variant=${variant}>Continue</swell-button>`,
            ),
            ...APPEARANCES.map((appearance) =>
              example(
                `${name(variant)} · ${appearance}`,
                html`<swell-button variant=${variant} appearance=${appearance}
                  >Continue</swell-button
                >`,
              ),
            ),
          ),
        )}`,
        "Without an appearance, a button takes its variant's setting.",
      ),
      section(
        "Sizes",
        html`${VARIANTS.map((variant) =>
          grid(
            ...SIZES.map((size) =>
              example(
                `${name(variant)} · ${size}`,
                html`<swell-button variant=${variant} size=${size}
                  >Continue</swell-button
                >`,
              ),
            ),
          ),
        )}`,
      ),
      section(
        "States",
        grid(
          ...VARIANTS.map((variant) =>
            example(
              `${name(variant)} · disabled`,
              html`<swell-button variant=${variant} disabled
                >Continue</swell-button
              >`,
            ),
          ),
          example(
            "With an icon",
            html`<swell-button>Continue${arrow}</swell-button>`,
          ),
        ),
      ),
    ),
};
