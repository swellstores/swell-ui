import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing } from "lit";
import { inArea } from "../../../stories/area.ts";
import {
  example,
  grid,
  section,
  sections,
  SIZE_CONTROL,
  sizeCaption,
  SIZES,
} from "../../../stories/sections.ts";
import "./switch.ts";

interface Args {
  label: string;
  hint: string;
  error: string;
  checked: boolean;
  invalid: boolean;
  disabled: boolean;
  size: "xsmall" | "small" | "medium" | "large" | "xlarge";
}

const meta: Meta<Args> = {
  title: "Core/Switch",
  component: "swell-switch",
};

export default meta;

type Story = StoryObj<Args>;

export const Playground: Story = {
  args: {
    label: "Sync products automatically",
    hint: "New and changed products are sent within the hour.",
    error: "Turn syncing on to continue.",
    checked: false,
    invalid: false,
    disabled: false,
    size: "medium",
  },
  argTypes: {
    size: SIZE_CONTROL,
  },
  render: ({ label, hint, error, checked, invalid, disabled, size }) => html`
    <swell-switch
      label=${label}
      hint=${hint || nothing}
      error=${error || nothing}
      ?checked=${checked}
      ?invalid=${invalid}
      ?disabled=${disabled}
      size=${size}
    ></swell-switch>
  `,
};

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "Sizes",
        grid(
          ...SIZES.map((size) =>
            example(
              sizeCaption(size),
              html`<swell-switch
                size=${size}
                label="Sync products automatically"
                hint="New and changed products are sent within the hour."
                checked
              ></swell-switch>`,
            ),
          ),
        ),
        "The label takes the text of the size, the track is 7px higher and twice that less 6 wide, and the target stays at least 24px.",
      ),
      section(
        "States",
        grid(
          example(
            "Off",
            html`<swell-switch
              label="Sync products automatically"
            ></swell-switch>`,
          ),
          example(
            "On",
            html`<swell-switch
              label="Sync products automatically"
              checked
            ></swell-switch>`,
          ),
          example(
            "With a hint",
            html`<swell-switch
              label="Sync products automatically"
              hint="New and changed products are sent within the hour."
            ></swell-switch>`,
          ),
          example(
            "Invalid with an error",
            html`<swell-switch
              label="Sync products automatically"
              error="Turn syncing on to continue."
              invalid
            ></swell-switch>`,
          ),
          example(
            "Disabled",
            html`<swell-switch
              label="Sync products automatically"
              disabled
            ></swell-switch>`,
          ),
          example(
            "Disabled and on",
            html`<swell-switch
              label="Sync products automatically"
              disabled
              checked
            ></swell-switch>`,
          ),
        ),
      ),
      section(
        "A host's label and thumb",
        grid(
          example(
            "A medium label in the quiet color, 10px from the track",
            inArea(
              "switch-label",
              {
                components: {
                  switch: {
                    gap: "10px",
                    label: {
                      font: { weight: 500 },
                      color: {
                        foreground: { light: "#5b6170", dark: "#b0b5c0" },
                      },
                    },
                    shadow: "0 1px 3px",
                    color: { shadow: "rgba(0, 0, 0, 0.4)" },
                  },
                },
              },
              html`<swell-switch
                label="Sync products automatically"
                checked
              ></swell-switch>`,
            ),
          ),
        ),
        "An area of the page configured on its own: switch.label.font.weight, switch.label.color.foreground, switch.gap, and the thumb's switch.shadow and switch.color.shadow.",
      ),
    ),
};
