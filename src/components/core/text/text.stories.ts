import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing } from "lit";
import { example, grid, section, sections } from "../../../stories/sections.ts";
import "./text.ts";

const TYPES = [
  "title",
  "heading",
  "subheading",
  "strong",
  "",
  "caption",
  "footnote",
  "eyebrow",
] as const;

/** The prototype's copy for each type; "" is body text. */
const COPY: Record<(typeof TYPES)[number], string> = {
  title: "Thank you, Ada!",
  heading: "Delivery",
  subheading: "Shipping address",
  strong: "Delivery date",
  "": "Free shipping on orders over $50.",
  caption: "Taxes are calculated at checkout.",
  footnote: "By placing the order you accept the terms of sale.",
  eyebrow: "Express checkout",
};

interface Args {
  text: string;
  type: (typeof TYPES)[number];
  variant: "primary" | "secondary";
}

const meta: Meta<Args> = {
  title: "Core/Text",
  component: "swell-text",
};

export default meta;

type Story = StoryObj<Args>;

export const Playground: Story = {
  args: { text: "Delivery", type: "heading", variant: "primary" },
  argTypes: {
    type: {
      control: { type: "select", labels: { "": "body (default)" } },
      options: [...TYPES],
    },
    variant: {
      control: {
        type: "inline-radio",
        labels: { primary: "primary (default)" },
      },
      options: ["primary", "secondary"],
    },
  },
  render: ({ text, type, variant }) => html`
    <swell-text type=${type || nothing} variant=${variant}>${text}</swell-text>
  `,
};

const types = (variant: "primary" | "secondary") =>
  grid(
    ...TYPES.map((type) =>
      example(
        `${type || "body"}${variant === "secondary" ? " · secondary" : ""}`,
        html`<swell-text type=${type || nothing} variant=${variant}
          >${COPY[type]}</swell-text
        >`,
      ),
    ),
  );

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "Types",
        types("primary"),
        "A title, a heading and a subheading are headings of level 1, 2 and 3; the level attribute makes text of any type a heading. An eyebrow is uppercase.",
      ),
      section("Variants", types("secondary")),
      section(
        "Levels",
        grid(
          example(
            "Strong · level 3",
            html`<swell-text type="strong" level="3"
              >Delivery date</swell-text
            >`,
          ),
          example(
            "Eyebrow · level 3",
            html`<swell-text type="eyebrow" level="3" variant="secondary"
              >Contact</swell-text
            >`,
          ),
        ),
      ),
    ),
};
