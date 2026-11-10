import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing, svg } from "lit";
import {
  example,
  grid,
  section,
  sections,
  SIZE_CONTROL,
  sizeCaption,
  SIZES,
} from "../../../stories/sections.ts";
import { withPromo } from "../../../stories/variant.ts";
import "./badge.ts";

interface Args {
  label: string;
  variant: "primary" | "secondary";
  appearance: "" | "filled" | "outline";
  size: "xsmall" | "small" | "medium" | "large" | "xlarge";
  icon: boolean;
}

const meta: Meta<Args> = {
  title: "Core/Badge",
  component: "swell-badge",
};

export default meta;

type Story = StoryObj<Args>;

/** The repeat icon of a subscription, for the `start` slot. */
const repeat = html`<svg
  slot="start"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="1.75"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  ${svg`<path d="m17 2 4 4-4 4"></path><path d="M3 11v-1a4 4 0 0 1 4-4h14"></path><path d="m7 22-4-4 4-4"></path><path d="M21 13v1a4 4 0 0 1-4 4H3"></path>`}
</svg>`;

export const Playground: Story = {
  args: {
    label: "Every 2 weeks",
    variant: "primary",
    appearance: "",
    size: "medium",
    icon: true,
  },
  argTypes: {
    variant: {
      control: {
        type: "inline-radio",
        labels: { primary: "primary (default)" },
      },
      options: ["primary", "secondary"],
    },
    appearance: {
      control: { type: "inline-radio", labels: { "": "outline (default)" } },
      options: ["", "filled"],
    },
    size: SIZE_CONTROL,
    icon: { name: "start icon", description: "An icon in the `start` slot." },
  },
  render: ({ label, variant, appearance, size, icon }) => html`
    <swell-badge
      variant=${variant}
      appearance=${appearance || nothing}
      size=${size}
      >${icon ? repeat : nothing}${label}</swell-badge
    >
  `,
};

const VARIANTS = ["primary", "secondary"] as const;
const APPEARANCES = ["outline", "filled"] as const;
const name = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "Variants and appearances",
        html`${VARIANTS.map((variant) =>
          grid(
            ...APPEARANCES.map((appearance) =>
              example(
                `${name(variant)} · ${appearance}`,
                html`<swell-badge variant=${variant} appearance=${appearance}
                  >New</swell-badge
                >`,
              ),
            ),
          ),
        )}`,
        "Without an appearance, a badge is an outline.",
      ),
      section(
        "A host's variant",
        withPromo(
          grid(
            ...APPEARANCES.map((appearance) =>
              example(
                `Promo · ${appearance}`,
                html`<swell-badge variant="promo" appearance=${appearance}
                  >25% off</swell-badge
                >`,
              ),
            ),
          ),
        ),
        'A host adds a variant as a palette of color, here promo: configure({ color: { promo: { background, foreground, border, accent } } }). An element takes it with variant="promo"; this one is the configuration of an area, so the page keeps its own.',
      ),
      section(
        "Sizes",
        grid(
          ...SIZES.map((size) =>
            example(
              sizeCaption(size),
              html`<div style="display: flex; gap: 8px; align-items: center">
                <swell-badge size=${size}>${repeat}Every 2 weeks</swell-badge>
                <swell-badge appearance="filled" size=${size}>2</swell-badge>
              </div>`,
            ),
          ),
        ),
        "The height is also the least width, so a filled one-digit count is a circle.",
      ),
      section(
        "In the checkout",
        grid(
          example(
            "Subscription",
            html`<swell-badge>${repeat}Every 2 weeks</swell-badge>`,
          ),
          example(
            "Discount",
            html`<swell-badge
              variant="secondary"
              appearance="filled"
              size="small"
              >25% off with Pour-over set</swell-badge
            >`,
          ),
          example(
            "Quantity",
            html`<span
              style="position: relative; display: inline-block; width: 48px; height: 48px; border-radius: 8px; background: light-dark(#eef0f3, #2b2e34)"
              ><swell-badge
                appearance="filled"
                size="small"
                style="position: absolute; top: -6px; inset-inline-end: -6px"
                >2</swell-badge
              ><span
                style="position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%)"
                >items</span
              ></span
            >`,
          ),
        ),
        "A badge is text only; the host places a count and gives it its context, here hidden text after it.",
      ),
    ),
};
