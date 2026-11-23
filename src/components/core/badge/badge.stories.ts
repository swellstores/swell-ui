import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing, svg } from "lit";
import { configure } from "../../../runtime/config.ts";
import { frameSettings } from "../../../stories/frame.ts";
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
  variant: "primary" | "secondary" | "destructive";
  type: "" | "success" | "warning" | "danger";
  appearance: "" | "filled" | "outline";
  size: "xsmall" | "small" | "medium" | "large" | "xlarge";
  icon: boolean;
  filledBorder: "none" | "solid";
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
    type: "",
    appearance: "",
    size: "medium",
    icon: true,
    filledBorder: "none",
  },
  argTypes: {
    variant: {
      control: {
        type: "inline-radio",
        labels: { primary: "primary (default)" },
      },
      options: ["primary", "secondary", "destructive"],
    },
    type: {
      control: { type: "inline-radio", labels: { "": "none" } },
      options: ["", "success", "warning", "danger"],
    },
    appearance: {
      control: { type: "inline-radio", labels: { "": "outline (default)" } },
      options: ["", "filled"],
    },
    size: SIZE_CONTROL,
    icon: { name: "start icon", description: "An icon in the `start` slot." },
    filledBorder: {
      name: "filled border",
      description:
        "The `badge.filled.border` setting; it applies to every filled badge on the page.",
      control: { type: "inline-radio", labels: { none: "none (default)" } },
      options: ["none", "solid"],
    },
  },
  // The decorator sets a page-wide setting, so the story renders in a frame of its own on the Docs page
  parameters: { docs: { story: { inline: false, iframeHeight: 120 } } },
  decorators: [
    (story, { args, globals }) => {
      configure(
        frameSettings(globals, {
          swellConfig: {
            components: { badge: { filled: { border: args.filledBorder } } },
          },
        }).config,
      );
      return story();
    },
  ],
  render: ({ label, variant, type, appearance, size, icon }) => html`
    <swell-badge
      variant=${variant}
      type=${type || nothing}
      appearance=${appearance || nothing}
      size=${size}
      >${icon ? repeat : nothing}${label}</swell-badge
    >
  `,
};

const VARIANTS = ["primary", "secondary"] as const;
const APPEARANCES = ["outline", "filled"] as const;
const name = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

const STATUS = { success: "Paid", warning: "Pending", danger: "Failed" };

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
        "Types",
        html`${APPEARANCES.map((appearance) =>
          grid(
            ...(["success", "warning", "danger"] as const).map((type) =>
              example(
                `${type} · ${appearance}`,
                html`<swell-badge type=${type} appearance=${appearance}
                  >${STATUS[type]}</swell-badge
                >`,
              ),
            ),
          ),
        )}`,
        "A type reports a status: a filled badge takes a soft fill of its color, an outline one a border in it.",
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

export const FilledBorder: Story = {
  name: "Filled, with a border",
  parameters: {
    controls: { disable: true },
    docs: { story: { inline: false, iframeHeight: 120 } },
    swellConfig: {
      components: {
        badge: {
          appearance: "filled",
          filled: { border: "solid" },
          padding: "10px",
        },
      },
    },
  },
  render: () => html`
    <div style="display: flex; flex-wrap: wrap; gap: 8px; align-items: center">
      <swell-badge>New</swell-badge>
      <swell-badge variant="secondary">Draft</swell-badge>
      <swell-badge type="success">Paid</swell-badge>
      <swell-badge type="warning">Pending</swell-badge>
      <swell-badge type="danger">Failed</swell-badge>
      <swell-badge size="small">2</swell-badge>
    </div>
  `,
};
