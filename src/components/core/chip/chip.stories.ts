import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing, svg, type TemplateResult } from "lit";
import {
  example,
  grid,
  section,
  sections,
  SIZE_CONTROL,
  sizeCaption,
  SIZES,
} from "../../../stories/sections.ts";
import "../input/input.ts";
import type { SwellChip } from "./chip.ts";
import "./chip.ts";

interface Args {
  value: string;
  "remove-label": string;
  icon: boolean;
  disabled: boolean;
  size: "xsmall" | "small" | "medium" | "large" | "xlarge";
}

const meta: Meta<Args> = {
  title: "Core/Chip",
  component: "swell-chip",
};

export default meta;

type Story = StoryObj<Args>;

const icon = (body: TemplateResult) =>
  html`<svg
    slot="start"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.75"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    ${body}
  </svg>`;

const TAG = icon(
  svg`<path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z"></path><circle cx="7.5" cy="7.5" r=".5"></circle>`,
);
const GIFT = icon(
  svg`<rect x="3" y="8" width="18" height="4" rx="1"></rect><path d="M12 8v13"></path><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"></path><path d="M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"></path>`,
);

export const Playground: Story = {
  args: {
    value: "WELCOME10",
    "remove-label": "Remove WELCOME10",
    icon: true,
    disabled: false,
    size: "medium",
  },
  argTypes: {
    size: SIZE_CONTROL,
    "remove-label": { description: "The name of the remove button." },
    icon: { name: "start icon", description: "An icon in the `start` slot." },
  },
  render: ({
    value,
    "remove-label": removeLabel,
    icon: withIcon,
    disabled,
    size,
  }) => html`
    <swell-chip remove-label=${removeLabel} size=${size} ?disabled=${disabled}
      >${withIcon ? TAG : nothing}${value}</swell-chip
    >
  `,
};

/** Removes the chip, as a host does, and moves the focus to the next chip or to the code field. */
function removeChip(event: Event) {
  const chip = event.target as SwellChip;
  const next =
    chip.nextElementSibling ?? chip.previousElementSibling ?? undefined;
  const field = chip
    .closest("[data-codes]")
    ?.querySelector<HTMLElement>("swell-input input");
  chip.remove();
  (next instanceof HTMLElement ? next : field)?.focus();
}

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "Chips",
        grid(
          example(
            "Discount code",
            html`<swell-chip remove-label="Remove WELCOME10"
              >${TAG}WELCOME10</swell-chip
            >`,
          ),
          example(
            "Gift card",
            html`<swell-chip remove-label="Remove gift card"
              >${GIFT}Gift card ••7XQ2</swell-chip
            >`,
          ),
          example(
            "Without an icon",
            html`<swell-chip remove-label="Remove SPRING">SPRING</swell-chip>`,
          ),
          example(
            "Disabled",
            html`<swell-chip remove-label="Remove WELCOME10" disabled
              >${TAG}WELCOME10</swell-chip
            >`,
          ),
          example(
            "In a disabled fieldset",
            html`<fieldset disabled style="display: contents">
              <swell-chip remove-label="Remove gift card"
                >${GIFT}Gift card ••7XQ2</swell-chip
              >
            </fieldset>`,
          ),
        ),
        "The remove button is named by remove-label, in the host's language. A disabled chip, by its attribute or a disabled fieldset, keeps its value legible and fades its remove button, which takes no focus or press.",
      ),
      section(
        "Sizes",
        grid(
          ...SIZES.map((size) =>
            example(
              sizeCaption(size),
              html`<swell-chip remove-label="Remove WELCOME10" size=${size}
                >${TAG}WELCOME10</swell-chip
              >`,
            ),
          ),
        ),
        "The remove button is as high as the chip, at least 24px, so its × sits in the middle of the chip's round end.",
      ),
      section(
        "Removal",
        html`<div data-codes style="display: grid; gap: 12px; max-width: 360px">
          <swell-input label="Discount code"></swell-input>
          <div
            style="display: flex; flex-wrap: wrap; gap: 8px"
            @remove=${removeChip}
          >
            <swell-chip remove-label="Remove WELCOME10"
              >${TAG}WELCOME10</swell-chip
            >
            <swell-chip remove-label="Remove gift card"
              >${GIFT}Gift card ••7XQ2</swell-chip
            >
          </div>
        </div>`,
        "The chip fires remove; this story removes it and moves the focus to the next chip or to the code field, as a host does.",
      ),
    ),
};
