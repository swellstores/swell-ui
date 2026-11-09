import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing } from "lit";
import { check, user } from "../../../stories/icons.ts";
import {
  example,
  grid,
  section,
  sections,
  SIZE_CONTROL,
  sizeCaption,
  SIZES,
} from "../../../stories/sections.ts";
import "../badge/badge.ts";
import "./thumbnail.ts";

interface Args {
  content: "initials" | "photo" | "icon";
  variant: "primary" | "secondary";
  size: "xsmall" | "small" | "medium" | "large" | "xlarge";
  shape: "" | "circle";
  count: string;
}

const meta: Meta<Args> = {
  title: "Core/Thumbnail",
  component: "swell-thumbnail",
};

export default meta;

type Story = StoryObj<Args>;

/** A stand-in photo: a bag on a warm background. */
const PHOTO =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56"><rect width="56" height="56" fill="#f2e9df"/><path d="M18 22h20l-2 20H20z" fill="#8b5e3c"/><path d="M23 22a5 5 0 0 1 10 0" fill="none" stroke="#8b5e3c" stroke-width="2"/></svg>',
  );

const photo = html`<img src=${PHOTO} alt="" />`;

const badge = (count: string) =>
  count
    ? html`<swell-badge slot="badge" size="small" appearance="filled"
        >${count}</swell-badge
      >`
    : nothing;

export const Playground: Story = {
  args: {
    content: "photo",
    variant: "secondary",
    size: "large",
    shape: "",
    count: "2",
  },
  argTypes: {
    content: {
      control: "inline-radio",
      options: ["initials", "photo", "icon"],
      description: "What the default slot holds.",
    },
    variant: {
      control: {
        type: "inline-radio",
        labels: { primary: "primary (default)" },
      },
      options: ["primary", "secondary"],
    },
    size: SIZE_CONTROL,
    shape: {
      control: { type: "inline-radio", labels: { "": "none (default)" } },
      options: ["", "circle"],
    },
    count: { description: "A badge in the `badge` slot." },
  },
  render: ({ content, variant, size, shape, count }) => html`
    <swell-thumbnail variant=${variant} size=${size} shape=${shape || nothing}
      >${content === "photo" ? photo : content === "icon" ? user("") : "Ak"}${badge(
        count,
      )}</swell-thumbnail
    >
  `,
};

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "Contents",
        grid(
          example(
            "A photo with a count",
            html`<swell-thumbnail size="large" variant="secondary"
              >${photo}${badge("2")}</swell-thumbnail
            >`,
          ),
          example(
            "No photo · secondary",
            html`<swell-thumbnail size="large" variant="secondary"
              >O${badge("1")}</swell-thumbnail
            >`,
          ),
          example(
            "Initials · circle",
            html`<swell-thumbnail shape="circle" size="xsmall"
              >AK</swell-thumbnail
            >`,
          ),
          example(
            "An icon · circle",
            html`<swell-thumbnail shape="circle" size="small"
              >${check("")}</swell-thumbnail
            >`,
          ),
        ),
        "A photo covers the box; initials and icons sit in its middle. The badge slot puts a count over the top end corner.",
      ),
      section(
        "Sizes",
        grid(
          ...SIZES.map((size) =>
            example(
              sizeCaption(size),
              html`<swell-thumbnail size=${size} variant="secondary"
                >${photo}</swell-thumbnail
              >`,
            ),
          ),
        ),
        "A thumbnail is as high as a control of its size.",
      ),
    ),
};
