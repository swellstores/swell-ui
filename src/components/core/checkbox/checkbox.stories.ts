import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing } from "lit";
import "./checkbox.ts";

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
  args: {
    label: "Email me with news and offers",
    hint: "You can unsubscribe at any time.",
    error: "Accept the terms to continue.",
    checked: false,
    invalid: false,
    disabled: false,
  },
};

export default meta;

type Story = StoryObj<Args>;

export const Playground: Story = {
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
  render: () => html`
    <div style="display: grid; gap: 16px; max-width: 360px">
      <swell-checkbox label="Unchecked"></swell-checkbox>
      <swell-checkbox label="Checked" checked></swell-checkbox>
      <swell-checkbox
        label="With a hint"
        hint="You can unsubscribe at any time."
      ></swell-checkbox>
      <swell-checkbox
        label="I accept the terms"
        error="Accept the terms to continue."
        invalid
      ></swell-checkbox>
      <swell-checkbox label="Disabled" disabled></swell-checkbox>
      <swell-checkbox
        label="Disabled and checked"
        disabled
        checked
      ></swell-checkbox>
    </div>
  `,
};
