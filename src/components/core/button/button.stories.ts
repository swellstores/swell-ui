import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing, svg } from "lit";
import { configure } from "../../../runtime/config.ts";
import { frameSettings } from "../../../stories/frame.ts";
import { inArea } from "../../../stories/area.ts";
import { plus } from "../../../stories/icons.ts";
import {
  example,
  grid,
  section,
  sections,
  SIZE_CONTROL,
  SIZES,
} from "../../../stories/sections.ts";
import { withPromo } from "../../../stories/variant.ts";
import type { SwellButton } from "./button.ts";
import "./button.ts";

interface Args {
  label: string;
  variant: "primary" | "secondary" | "destructive";
  appearance: "" | "filled" | "outline" | "plain";
  size: "xsmall" | "small" | "medium" | "large" | "xlarge";
  shape: "" | "pill";
  href: string;
  disabled: boolean;
  loading: boolean;
  success: boolean;
  arrow: boolean;
  outlineHover: "border" | "fill";
  press: "shrink" | "sink";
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
    appearance: "filled",
    size: "medium",
    shape: "",
    href: "",
    disabled: false,
    loading: false,
    success: false,
    arrow: true,
    outlineHover: "border",
    press: "shrink",
  },
  argTypes: {
    variant: {
      control: {
        type: "inline-radio",
        labels: { primary: "primary (default)" },
      },
      options: ["primary", "secondary", "destructive"],
    },
    appearance: {
      control: {
        type: "inline-radio",
        labels: {
          filled: "filled (default for primary and destructive)",
          outline: "outline (default for secondary)",
        },
      },
      options: ["filled", "outline", "plain"],
    },
    size: SIZE_CONTROL,
    shape: {
      control: { type: "inline-radio", labels: { "": "none (default)" } },
      options: ["", "pill"],
    },
    arrow: { name: "end arrow", description: "An arrow in the `end` slot." },
    outlineHover: {
      name: "outline hover",
      description:
        "The `button.outline.hover` setting; it applies to every outline button on the page.",
      control: { type: "inline-radio", labels: { border: "border (default)" } },
      options: ["border", "fill"],
    },
    press: {
      description:
        "The `button.press` setting; it applies to every button on the page.",
      control: { type: "inline-radio", labels: { shrink: "shrink (default)" } },
      options: ["shrink", "sink"],
    },
  },
  // The decorator sets a page-wide setting, so the story renders in a frame of its own on the Docs page
  parameters: { docs: { story: { inline: false, iframeHeight: 160 } } },
  decorators: [
    (story, { args, globals }) => {
      configure(
        frameSettings(globals, {
          swellConfig: {
            components: {
              button: {
                outline: { hover: args.outlineHover },
                press: args.press,
              },
            },
          },
        }).config,
      );
      return story();
    },
  ],
  render: ({
    label,
    variant,
    appearance,
    size,
    shape,
    href,
    disabled,
    loading,
    success,
    arrow,
  }) => html`
    <swell-button
      variant=${variant}
      appearance=${appearance || nothing}
      size=${size}
      shape=${shape || nothing}
      href=${href || nothing}
      ?disabled=${disabled}
      ?loading=${loading}
      ?success=${success}
    >
      ${label}${arrow ? icon("end", ARROW) : nothing}
    </swell-button>
  `,
};

const VARIANTS = ["primary", "secondary", "destructive"] as const;
/** The appearance each variant takes from its setting when the element has none. */
const DEFAULT_APPEARANCE = {
  primary: "filled",
  secondary: "outline",
  destructive: "filled",
} as const;
const APPEARANCES = ["filled", "outline", "plain"] as const;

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
            ...APPEARANCES.map((appearance) =>
              appearance === DEFAULT_APPEARANCE[variant]
                ? example(
                    `${name(variant)} · ${appearance} (default)`,
                    html`<swell-button variant=${variant}
                      >Continue</swell-button
                    >`,
                  )
                : example(
                    `${name(variant)} · ${appearance}`,
                    html`<swell-button
                      variant=${variant}
                      appearance=${appearance}
                      >Continue</swell-button
                    >`,
                  ),
            ),
          ),
        )}`,
        "Without an appearance, a button takes its variant's setting.",
      ),
      section(
        "A host's variant",
        withPromo(
          grid(
            ...APPEARANCES.map((appearance) =>
              example(
                `Promo · ${appearance}`,
                html`<swell-button variant="promo" appearance=${appearance}
                  >Get 25% off</swell-button
                >`,
              ),
            ),
          ),
        ),
        'A host adds a variant as a palette of color, here promo: configure({ color: { promo: { background, foreground, border, accent } } }). An element takes it with variant="promo"; this one is the configuration of an area, so the page keeps its own.',
      ),
      section(
        "Sizes",
        html`${VARIANTS.map((variant) =>
          grid(
            ...SIZES.map((size) =>
              example(
                `${name(variant)} · ${size}${size === "medium" ? " (default)" : ""}`,
                html`<swell-button variant=${variant} size=${size}
                  >Continue</swell-button
                >`,
              ),
            ),
          ),
        )}`,
      ),
      section(
        "A host's radius and padding per size",
        inArea(
          "button-sizes",
          {
            border: { xsmall: { radius: "3px" }, small: { radius: "3px" } },
            components: { button: { large: { padding: "24px" } } },
          },
          grid(
            ...SIZES.map((size) =>
              example(
                `${name(size)}`,
                html`<swell-button size=${size}>Continue</swell-button>`,
              ),
            ),
          ),
        ),
        "An area of the page configured on its own: border.xsmall.radius and border.small.radius round the small steps less, and button.large.padding widens the sides of large buttons.",
      ),
      section(
        "Shape",
        grid(
          ...APPEARANCES.map((appearance) =>
            example(
              `Pill · ${appearance}`,
              html`<swell-button shape="pill" appearance=${appearance}
                >Continue</swell-button
              >`,
            ),
          ),
          example(
            "Pill · xsmall · start icon",
            html`<swell-button shape="pill" size="xsmall" type="button"
              >${plus("start")}Add</swell-button
            >`,
          ),
        ),
        "A pill's corners are fully round in every variant, appearance and size, whatever the corner radius of the host's buttons. It pads its sides by its size, as every button does.",
      ),
      section(
        "A link",
        grid(
          example(
            "With href",
            html`<swell-button href="#" variant="secondary"
              >My account</swell-button
            >`,
          ),
          example(
            "An icon alone",
            html`<swell-button
              href="#"
              variant="secondary"
              shape="pill"
              aria-label="Next"
              >${icon("start", ARROW)}</swell-button
            >`,
          ),
        ),
        "With href the button is a link: it follows its href and never submits a form. A link of an icon alone takes its name from its aria-label.",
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
        "Icons in the start and end slots are drawn 4px larger than the text; the end icon moves toward the end on hover.",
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

/** Under the pointer an outline button takes the quiet fill, as the plain one beside it does. */
export const OutlineFill: Story = {
  name: "Outline that fills under the pointer",
  parameters: {
    controls: { disable: true },
    docs: { story: { inline: false, iframeHeight: 120 } },
    swellConfig: { components: { button: { outline: { hover: "fill" } } } },
  },
  render: () => html`
    <div style="display: flex; gap: 12px">
      <swell-button appearance="outline">Cancel</swell-button>
      <swell-button variant="secondary">Cancel</swell-button>
      <swell-button appearance="plain">Cancel</swell-button>
    </div>
  `,
};
