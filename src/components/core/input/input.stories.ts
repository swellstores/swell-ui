import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { frameSettings } from "../../../stories/frame.ts";
import { html, nothing } from "lit";
import { configure } from "../../../runtime/config.ts";
import { example, grid, section, sections } from "../../../stories/sections.ts";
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
};

export default meta;

type Story = StoryObj<Args>;

export const Playground: Story = {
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
  parameters: { docs: { story: { inline: false, iframeHeight: 360 } } },
  decorators: [
    (story, { args, globals }) => {
      configure(
        frameSettings(globals, {
          swellConfig: {
            control: { field: { label: { position: args.labelPosition } } },
          },
        }).config,
      );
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

const APPEARANCES = ["outline", "filled", "underline"] as const;
const SIZES = ["small", "medium", "large"] as const;

const name = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "Appearances",
        grid(
          ...APPEARANCES.map((appearance) =>
            example(
              name(appearance),
              html`<swell-input
                appearance=${appearance}
                label="City"
                value="Oslo"
              ></swell-input>`,
            ),
          ),
        ),
      ),
      section(
        "Sizes",
        grid(
          ...SIZES.map((size) =>
            example(
              name(size),
              html`<swell-input
                size=${size}
                label=${`Size ${size}`}
              ></swell-input>`,
            ),
          ),
        ),
      ),
      section(
        "States",
        html`${APPEARANCES.map((appearance) =>
          grid(
            example(
              `${name(appearance)} · placeholder`,
              html`<swell-input
                appearance=${appearance}
                label="Name"
                placeholder="Ada Lovelace"
              ></swell-input>`,
            ),
            example(
              `${name(appearance)} · with a hint`,
              html`<swell-input
                appearance=${appearance}
                label="City"
                value="Oslo"
                hint="Where we deliver."
              ></swell-input>`,
            ),
            example(
              `${name(appearance)} · invalid with an error`,
              html`<swell-input
                appearance=${appearance}
                label="Email"
                value="ada@"
                error="Enter an email address."
                invalid
              ></swell-input>`,
            ),
            example(
              `${name(appearance)} · disabled`,
              html`<swell-input
                appearance=${appearance}
                label="Company"
                disabled
              ></swell-input>`,
            ),
            example(
              `${name(appearance)} · read-only`,
              html`<swell-input
                appearance=${appearance}
                label="Order number"
                value="SW-10482"
                readonly
              ></swell-input>`,
            ),
          ),
        )}`,
        "Every state in each appearance.",
      ),
    ),
};

const column = "display: grid; gap: 16px; max-width: 360px";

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

export const FloatingLabel: Story = {
  parameters: {
    controls: { disable: true },
    docs: { story: { inline: false, iframeHeight: 420 } },
    swellConfig: { control: { field: { label: { position: "floating" } } } },
  },
  render: () => html`
    <div style=${column}>
      ${APPEARANCES.map((appearance) => states(appearance))}
      ${SIZES.map(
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
