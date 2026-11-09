import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing } from "lit";
import { example, grid, section, sections } from "../../../stories/sections.ts";
import "./textarea.ts";

interface Args {
  label: string;
  hint: string;
  error: string;
  placeholder: string;
  rows: number;
  invalid: boolean;
  disabled: boolean;
  appearance: "" | "outline" | "filled" | "underline";
  size: "xsmall" | "small" | "medium" | "large" | "xlarge";
}

const meta: Meta<Args> = {
  title: "Core/Textarea",
  component: "swell-textarea",
};

export default meta;

type Story = StoryObj<Args>;

const APPEARANCES = ["outline", "filled", "underline"] as const;

const SIZES = ["xsmall", "small", "medium", "large", "xlarge"];

export const Playground: Story = {
  args: {
    label: "Delivery note",
    hint: "The courier sees it.",
    error: "Keep the note under 200 characters.",
    placeholder: "Leave at the door",
    rows: 2,
    invalid: false,
    disabled: false,
    appearance: "",
    size: "medium",
  },
  argTypes: {
    appearance: {
      control: { type: "inline-radio", labels: { "": "outline (default)" } },
      options: ["", "filled", "underline"],
    },
    size: {
      control: { type: "inline-radio", labels: { medium: "medium (default)" } },
      options: SIZES,
    },
    rows: { control: { type: "number", min: 1, max: 8 } },
  },
  render: ({
    label,
    hint,
    error,
    placeholder,
    rows,
    invalid,
    disabled,
    appearance,
    size,
  }) => html`
    <div style="max-width: 420px">
      <swell-textarea
        label=${label}
        hint=${hint || nothing}
        error=${error || nothing}
        placeholder=${placeholder || nothing}
        rows=${rows}
        appearance=${appearance || nothing}
        size=${size}
        ?invalid=${invalid}
        ?disabled=${disabled}
      ></swell-textarea>
    </div>
  `,
};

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
              html`<swell-textarea
                appearance=${appearance}
                label="Delivery note"
                value="Leave at the door"
              ></swell-textarea>`,
            ),
          ),
        ),
      ),
      section(
        "Sizes",
        grid(
          ...SIZES.map((size) =>
            example(
              size === "medium" ? "Medium (default)" : name(size),
              html`<swell-textarea
                size=${size}
                label="Delivery note"
                value="Leave at the door"
              ></swell-textarea>`,
            ),
          ),
        ),
        "At xsmall the label sits above the field: a floating label needs about 40px.",
      ),
      section(
        "States",
        grid(
          example(
            "Placeholder",
            html`<swell-textarea
              label="Delivery note"
              placeholder="Leave at the door"
            ></swell-textarea>`,
          ),
          example(
            "With a hint",
            html`<swell-textarea
              label="Delivery note"
              hint="The courier sees it."
            ></swell-textarea>`,
          ),
          example(
            "Invalid with an error",
            html`<swell-textarea
              label="Delivery note"
              value="Ring twice, then call"
              error="Keep the note under 20 characters."
              invalid
            ></swell-textarea>`,
          ),
          example(
            "Disabled",
            html`<swell-textarea
              label="Delivery note"
              disabled
            ></swell-textarea>`,
          ),
          example(
            "Four rows",
            html`<swell-textarea
              label="Gift message"
              rows="4"
            ></swell-textarea>`,
          ),
        ),
        "The label floats by default; rows set the height.",
      ),
    ),
};

export const LabelAbove: Story = {
  name: "Label above",
  parameters: {
    controls: { disable: true },
    swellConfig: { field: { label: { position: "above" } } },
  },
  render: () => html`
    <div style="display: grid; gap: 16px; max-width: 360px">
      <swell-textarea
        label="Delivery note"
        placeholder="Leave at the door"
        hint="The courier sees it."
      ></swell-textarea>
      <swell-textarea
        label="Delivery note"
        value="Ring twice, then call"
        error="Keep the note under 20 characters."
        invalid
      ></swell-textarea>
    </div>
  `,
};
