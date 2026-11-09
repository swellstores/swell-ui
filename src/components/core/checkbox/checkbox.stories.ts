import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing } from "lit";
import { example, grid, section, sections } from "../../../stories/sections.ts";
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

const SIZES = ["xsmall", "small", "medium", "large", "xlarge"];

const name = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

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
    size: {
      control: { type: "inline-radio", labels: { medium: "medium (default)" } },
      options: SIZES,
    },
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
              size === "medium" ? "Medium (default)" : name(size),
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
    ),
};
