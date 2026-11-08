import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing, svg } from "lit";
import { example, grid, section, sections } from "../../../stories/sections.ts";
import type { SwellButton } from "./button.ts";
import "./button.ts";

interface Args {
  label: string;
  variant: "primary" | "secondary";
  appearance: "" | "filled" | "outline" | "plain";
  size: "xsmall" | "small" | "medium" | "large";
  disabled: boolean;
  loading: boolean;
  success: boolean;
  arrow: boolean;
}

const meta: Meta<Args> = {
  title: "Core/Button",
  component: "swell-button",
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
    loading: false,
    success: false,
    arrow: true,
  },
  argTypes: {
    variant: { control: "inline-radio", options: ["primary", "secondary"] },
    appearance: {
      control: { type: "inline-radio", labels: { "": "default" } },
      options: ["", "filled", "outline", "plain"],
    },
    size: {
      control: "inline-radio",
      options: ["xsmall", "small", "medium", "large"],
    },
    arrow: { name: "end arrow", description: "An arrow in the `end` slot." },
  },
  render: ({
    label,
    variant,
    appearance,
    size,
    disabled,
    loading,
    success,
    arrow,
  }) => html`
    <swell-button
      variant=${variant}
      appearance=${appearance || nothing}
      size=${size}
      ?disabled=${disabled}
      ?loading=${loading}
      ?success=${success}
    >
      ${label}${arrow ? icon("end", ARROW) : nothing}
    </swell-button>
  `,
};

const VARIANTS = ["primary", "secondary"] as const;
const APPEARANCES = ["filled", "outline", "plain"] as const;
const SIZES = ["xsmall", "small", "medium", "large"] as const;

const name = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

const ARROW = svg`<path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path>`;
const LOCK = svg`<rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path>`;

/** A decorative icon for the `start` or `end` slot. */
const icon = (slot: "start" | "end", paths: ReturnType<typeof svg>) => html`
  <svg
    slot=${slot}
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.75"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    ${paths}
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
        ),
      ),
      section(
        "Icons",
        grid(
          example(
            "End",
            html`<swell-button
              >Continue to delivery${icon("end", ARROW)}</swell-button
            >`,
          ),
          example(
            "Start",
            html`<swell-button size="large"
              >${icon("start", LOCK)}Pay $123.18</swell-button
            >`,
          ),
        ),
        "Icons in the start and end slots are drawn at 18px; the end icon moves toward the end on hover.",
      ),
      section(
        "Loading and success",
        grid(
          ...VARIANTS.map((variant) =>
            example(
              `${name(variant)} · loading`,
              html`<swell-button variant=${variant} loading
                >Processing…</swell-button
              >`,
            ),
          ),
          example(
            "Success",
            html`<swell-button size="large" success>Paid</swell-button>`,
          ),
        ),
        "A loading button shows a spinner; a successful one takes the success color and draws a check, whatever its variant. Both ignore clicks and keep their focus.",
      ),
      section(
        "Shake",
        grid(
          example(
            "Shakes on click",
            html`<swell-button
              size="large"
              type="button"
              @click=${(event: Event) =>
                (event.currentTarget as SwellButton).shake()}
              >Pay $123.18</swell-button
            >`,
          ),
        ),
        "The host calls shake() after a failed attempt to pay, such as a declined card; each call starts the shake again.",
      ),
    ),
};
