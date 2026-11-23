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
import "./checkbox.ts";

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
  title: "Core/Checkbox",
  component: "swell-checkbox",
};

export default meta;

type Story = StoryObj<Args>;

export const Playground: Story = {
  args: {
    label: "Email me with news and offers",
    hint: "You can unsubscribe at any time.",
    error: "Accept the terms to continue.",
    checked: false,
    invalid: false,
    disabled: false,
    size: "medium",
  },
  argTypes: {
    size: SIZE_CONTROL,
  },
  render: ({ label, hint, error, checked, invalid, disabled, size }) => html`
    <swell-checkbox
      label=${label}
      hint=${hint || nothing}
      error=${error || nothing}
      ?checked=${checked}
      ?invalid=${invalid}
      ?disabled=${disabled}
      size=${size}
    ></swell-checkbox>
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
              html`<swell-checkbox
                size=${size}
                label="Email me with news and offers"
                hint="You can unsubscribe at any time."
                checked
              ></swell-checkbox>`,
            ),
          ),
        ),
        "The label takes the text of the size, the box is 2px larger, and the target stays at least 24px.",
      ),
      section(
        "States",
        grid(
          example(
            "Unchecked",
            html`<swell-checkbox
              label="Email me with news and offers"
            ></swell-checkbox>`,
          ),
          example(
            "Checked",
            html`<swell-checkbox
              label="Email me with news and offers"
              checked
            ></swell-checkbox>`,
          ),
          example(
            "With a hint",
            html`<swell-checkbox
              label="Email me with news and offers"
              hint="You can unsubscribe at any time."
            ></swell-checkbox>`,
          ),
          example(
            "Invalid with an error",
            html`<swell-checkbox
              label="I accept the terms"
              error="Accept the terms to continue."
              invalid
            ></swell-checkbox>`,
          ),
          example(
            "Disabled",
            html`<swell-checkbox
              label="Email me with news and offers"
              disabled
            ></swell-checkbox>`,
          ),
          example(
            "Disabled and checked",
            html`<swell-checkbox
              label="Email me with news and offers"
              disabled
              checked
            ></swell-checkbox>`,
          ),
        ),
      ),
      section(
        "A host's label",
        grid(
          example(
            "A medium label in the quiet color, 10px from the box",
            inArea(
              "checkbox-label",
              {
                components: {
                  checkbox: {
                    gap: "10px",
                    label: {
                      font: { weight: 500 },
                      color: {
                        foreground: { light: "#5b6170", dark: "#b0b5c0" },
                      },
                    },
                    color: { foreground: "#ffffff" },
                  },
                },
              },
              html`<swell-checkbox
                label="Email me with news and offers"
                checked
              ></swell-checkbox>`,
            ),
          ),
        ),
        "An area of the page configured on its own: checkbox.label.font.weight, checkbox.label.color.foreground, checkbox.gap and the check's checkbox.color.foreground.",
      ),
    ),
};
