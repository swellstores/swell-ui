import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing } from "lit";
import { arrowLeft, arrowRight, plus } from "../../../stories/icons.ts";
import {
  example,
  grid,
  section,
  sections,
  SIZE_CONTROL,
  sizeCaption,
  SIZES,
} from "../../../stories/sections.ts";
import "../text/text.ts";
import "./link.ts";

interface Args {
  text: string;
  href: string;
  variant: "primary" | "secondary";
  appearance: "underline" | "plain";
  size: "xsmall" | "small" | "medium" | "large" | "xlarge";
}

const meta: Meta<Args> = {
  title: "Core/Link",
  component: "swell-link",
};

export default meta;

type Story = StoryObj<Args>;

export const Playground: Story = {
  args: {
    text: "Edit",
    href: "#",
    variant: "primary",
    appearance: "underline",
    size: "medium",
  },
  argTypes: {
    // A link in text takes the font around it, so only a plain link has sizes.
    size: { ...SIZE_CONTROL, if: { arg: "appearance", eq: "plain" } },
    variant: {
      control: {
        type: "inline-radio",
        labels: { primary: "primary (default)" },
      },
      options: ["primary", "secondary"],
    },
    appearance: {
      control: {
        type: "inline-radio",
        labels: { underline: "underline (default)" },
      },
      options: ["underline", "plain"],
    },
  },
  render: ({ text, href, variant, appearance, size }) =>
    html`<swell-link
      href=${href || nothing}
      variant=${variant}
      appearance=${appearance}
      size=${size}
      >${text}</swell-link
    >`,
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
      section(
        "Appearances",
        grid(
          example(
            "Plain · a button",
            html`<swell-link appearance="plain">Change</swell-link>`,
          ),
          example(
            "Plain · a link",
            html`<swell-link appearance="plain" href="#"
              >Forgot password?</swell-link
            >`,
          ),
          example(
            "Plain · start icon",
            html`<swell-link appearance="plain"
              >${plus("start")}Add apartment, suite, etc.</swell-link
            >`,
          ),
          example(
            "Plain · secondary",
            html`<swell-link appearance="plain" variant="secondary"
              >${arrowLeft("start")}Back</swell-link
            >`,
          ),
        ),
        "A plain link stands on its own: no underline, the text of a field hint, at least 24px high. Only the attribute makes a link plain, so a link in text keeps its underline.",
      ),
      section(
        "Sizes",
        grid(
          ...SIZES.map((size) =>
            example(
              sizeCaption(size),
              html`<swell-link appearance="plain" size=${size}
                >${plus("start")}Add apartment, suite, etc.</swell-link
              >`,
            ),
          ),
        ),
        "A plain link takes the text of a field hint at its size, one step smaller than the text and at least 12px, with an icon 2px larger.",
      ),
      section(
        "Without href",
        grid(
          example(
            "A button in a sentence",
            html`<swell-text type="caption"
              >Have an account? <swell-link>Sign in</swell-link></swell-text
            >`,
          ),
        ),
        "Without href the link itself is a button: its own aria-label and aria-expanded name and describe it, it fires click on Enter and Space, and it never submits a form.",
      ),
      section(
        "Icons",
        grid(
          example(
            "Start",
            html`<swell-text
              ><swell-link href="#"
                >${plus("start")}Add apartment, suite, etc.</swell-link
              ></swell-text
            >`,
          ),
          example(
            "Start · secondary",
            html`<swell-text
              ><swell-link href="#" variant="secondary"
                >${arrowLeft("start")}Back</swell-link
              ></swell-text
            >`,
          ),
          example(
            "An icon alone",
            html`<swell-link href="#" aria-label="Back to the store"
              >${arrowLeft("start")}</swell-link
            >`,
          ),
          example(
            "End",
            html`<swell-text
              ><swell-link href="#"
                >Next${arrowRight("end")}</swell-link
              ></swell-text
            >`,
          ),
        ),
        "An svg in the start or end slot is 2px larger than the text and sits the text − 7px from it; a link with an icon keeps its text on one line. A link of an icon alone takes its name from its aria-label.",
      ),
    ),
};
