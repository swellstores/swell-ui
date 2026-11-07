import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing } from "lit";
import { example, grid, section, sections } from "../../../stories/sections.ts";
import { tokensMarkdown } from "../../../stories/tokens.ts";
import "./checkbox.ts";
import tokens from "./tokens.json";

interface Args {
  label: string;
  hint: string;
  error: string;
  checked: boolean;
  invalid: boolean;
  disabled: boolean;
}

const meta: Meta<Args> = {
  title: "Core/Checkbox",
  component: "swell-checkbox",
  parameters: {
    docs: {
      description: {
        component: `A checkbox: a native checkbox with its label, hint and error, rendered into light DOM.\n\n${tokensMarkdown(tokens)}`,
      },
    },
  },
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
  },
  render: ({ label, hint, error, checked, invalid, disabled }) => html`
    <swell-checkbox
      label=${label}
      hint=${hint || nothing}
      error=${error || nothing}
      ?checked=${checked}
      ?invalid=${invalid}
      ?disabled=${disabled}
    ></swell-checkbox>
  `,
};

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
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
