import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing } from "lit";
import { configure } from "../../../runtime/config.ts";
import "./input.ts";

interface Args {
  label: string;
  hint: string;
  error: string;
  invalid: boolean;
  disabled: boolean;
  appearance: "" | "outline" | "filled" | "underline";
  size: "small" | "medium" | "large";
  labelPosition: "above" | "floating";
}

const meta: Meta<Args> = {
  title: "Core/Input",
  component: "swell-input",
  args: {
    label: "Email",
    hint: "We send the receipt here.",
    error: "Enter an email address.",
    invalid: false,
    disabled: false,
    appearance: "",
    size: "medium",
    labelPosition: "above",
  },
  argTypes: {
    appearance: {
      control: { type: "inline-radio", labels: { "": "default" } },
      options: ["", "outline", "filled", "underline"],
    },
    size: { control: "inline-radio", options: ["small", "medium", "large"] },
    labelPosition: {
      name: "label position",
      description:
        "The `control.field.label.position` setting; it applies to every field on the page.",
      control: "inline-radio",
      options: ["above", "floating"],
    },
  },
};

export default meta;

type Story = StoryObj<Args>;

export const Playground: Story = {
  decorators: [
    (story, { args }) => {
      configure({
        control: { field: { label: { position: args.labelPosition } } },
      });
      return story();
    },
  ],
  render: ({ label, hint, error, invalid, disabled, appearance, size }) => html`
    <swell-input
      label=${label}
      hint=${hint || nothing}
      error=${error || nothing}
      appearance=${appearance || nothing}
      size=${size}
      type="email"
      autocomplete="email"
      ?invalid=${invalid}
      ?disabled=${disabled}
    ></swell-input>
  `,
};

const grid = "display: grid; gap: 16px; max-width: 360px";

const states = (appearance: string) => html`
  <swell-input
    appearance=${appearance}
    label="Name"
    placeholder="Ada Lovelace"
  ></swell-input>
  <swell-input
    appearance=${appearance}
    label="City"
    value="Oslo"
    hint="Where we deliver."
  ></swell-input>
  <swell-input
    appearance=${appearance}
    label="Email"
    value="ada@"
    error="Enter an email address."
    invalid
  ></swell-input>
  <swell-input appearance=${appearance} label="Company" disabled></swell-input>
`;

export const Overview: Story = {
  render: () => html`
    <div style=${grid}>
      ${(["outline", "filled", "underline"] as const).map((appearance) => states(appearance))}
      ${(["small", "medium", "large"] as const).map(
        (size) =>
          html`<swell-input
            size=${size}
            label=${`Size ${size}`}
          ></swell-input>`,
      )}
    </div>
  `,
};

export const FloatingLabel: Story = {
  parameters: {
    swellConfig: { control: { field: { label: { position: "floating" } } } },
  },
  render: () => html`
    <div style=${grid}>
      ${(["outline", "filled", "underline"] as const).map((appearance) => states(appearance))}
      ${(["small", "medium", "large"] as const).map(
        (size) =>
          html`<swell-input
            size=${size}
            label=${`Size ${size}`}
            value="Oslo"
          ></swell-input>`,
      )}
      <swell-input placeholder="Search products"></swell-input>
    </div>
  `,
};
