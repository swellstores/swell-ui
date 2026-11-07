import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing } from "lit";
import "./button.ts";

interface Args {
  label: string;
  variant: "primary" | "secondary";
  appearance: "" | "filled" | "outline" | "plain";
  size: "small" | "medium" | "large";
  disabled: boolean;
}

const meta: Meta<Args> = {
  title: "Core/Button",
  component: "swell-button",
  args: {
    label: "Continue",
    variant: "primary",
    appearance: "",
    size: "medium",
    disabled: false,
  },
  argTypes: {
    variant: { control: "inline-radio", options: ["primary", "secondary"] },
    appearance: {
      control: { type: "inline-radio", labels: { "": "default" } },
      options: ["", "filled", "outline", "plain"],
    },
    size: { control: "inline-radio", options: ["small", "medium", "large"] },
  },
};

export default meta;

type Story = StoryObj<Args>;

export const Playground: Story = {
  render: ({ label, variant, appearance, size, disabled }) => html`
    <swell-button
      variant=${variant}
      appearance=${appearance || nothing}
      size=${size}
      ?disabled=${disabled}
    >
      ${label}
    </swell-button>
  `,
};

const row =
  "display: flex; flex-wrap: wrap; gap: 12px; align-items: center; margin-bottom: 16px";

export const Overview: Story = {
  render: () => html`
    ${(["primary", "secondary"] as const).map(
      (variant) => html`
        <div style=${row}>
          <swell-button variant=${variant}>${variant}</swell-button>
          ${(["filled", "outline", "plain"] as const).map(
            (appearance) =>
              html`<swell-button variant=${variant} appearance=${appearance}
                >${appearance}</swell-button
              >`,
          )}
          <swell-button variant=${variant} disabled>Disabled</swell-button>
        </div>
        <div style=${row}>
          ${(["small", "medium", "large"] as const).map(
            (size) =>
              html`<swell-button variant=${variant} size=${size}
                >${size}</swell-button
              >`,
          )}
        </div>
      `,
    )}
  `,
};
