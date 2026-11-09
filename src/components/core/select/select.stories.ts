import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing } from "lit";
import { example, grid, section, sections } from "../../../stories/sections.ts";
import "./select-option.ts";
import "./select.ts";

interface Args {
  appearance: "outline" | "filled" | "underline";
  size: "xsmall" | "small" | "medium" | "large" | "xlarge";
  label: string;
  hint: string;
  error: string;
  placeholder: string;
  value: string;
  invalid: boolean;
  required: boolean;
  disabled: boolean;
}

/** A flag drawn as two stripes, so the stories need no network. */
const flag = (top: string, bottom: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="14"><rect width="20" height="7" fill="${top}"/><rect y="7" width="20" height="7" fill="${bottom}"/></svg>`,
  )}`;

const countries = () => html`
  <swell-select-option value="US">United States</swell-select-option>
  <swell-select-option value="CA">Canada</swell-select-option>
  <swell-select-option value="GB">United Kingdom</swell-select-option>
  <swell-select-option value="DE">Germany</swell-select-option>
  <swell-select-option value="MX" disabled>Mexico</swell-select-option>
`;

const flagged = () => html`
  <swell-select-option value="US">
    <img slot="start" src=${flag("#b22234", "#3c3b6e")} alt="" />
    United States
  </swell-select-option>
  <swell-select-option value="CA" hint="Duties included">
    <img slot="start" src=${flag("#d52b1e", "#ffffff")} alt="" />
    Canada
  </swell-select-option>
  <swell-select-option value="DE" hint="Ships in 5–7 days">
    <img slot="start" src=${flag("#000000", "#dd0000")} alt="" />
    Germany
  </swell-select-option>
  <swell-select-option value="MX" disabled>
    <img slot="start" src=${flag("#006847", "#ce1126")} alt="" />
    Mexico
  </swell-select-option>
`;

const meta: Meta<Args> = {
  title: "Core/Select",
  component: "swell-select",
};

export default meta;

type Story = StoryObj<Args>;

export const Playground: Story = {
  args: {
    appearance: "outline",
    size: "medium",
    label: "Country",
    hint: "",
    error: "Choose a country.",
    placeholder: "Select a country",
    value: "US",
    invalid: false,
    required: false,
    disabled: false,
  },
  argTypes: {
    appearance: {
      control: {
        type: "inline-radio",
        labels: { outline: "outline (default)" },
      },
      options: ["outline", "filled", "underline"],
    },
    size: {
      control: { type: "inline-radio", labels: { medium: "medium (default)" } },
      options: ["xsmall", "small", "medium", "large", "xlarge"],
    },
    value: {
      control: { type: "inline-radio", labels: { "": "none" } },
      options: ["", "US", "CA", "GB", "DE"],
    },
  },
  render: ({
    appearance,
    size,
    label,
    hint,
    error,
    placeholder,
    value,
    invalid,
    required,
    disabled,
  }) => html`
    <div style="max-width: 360px">
      <swell-select
        appearance=${appearance}
        size=${size}
        label=${label}
        hint=${hint || nothing}
        error=${error || nothing}
        placeholder=${placeholder || nothing}
        .value=${value}
        ?invalid=${invalid}
        ?required=${required}
        ?disabled=${disabled}
      >
        ${countries()}
      </swell-select>
    </div>
  `,
};

const SIZES = ["xsmall", "small", "medium", "large", "xlarge"] as const;

/** A size as a caption: its name with a capital. */
const name = (size: string) => size.charAt(0).toUpperCase() + size.slice(1);

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "Appearances",
        grid(
          example(
            "Outline",
            html`<swell-select label="Country" value="US"
              >${countries()}</swell-select
            >`,
          ),
          example(
            "Filled",
            html`<swell-select label="Country" value="US" appearance="filled">
              ${countries()}
            </swell-select>`,
          ),
          example(
            "Underline",
            html`<swell-select
              label="Country"
              value="US"
              appearance="underline"
            >
              ${countries()}
            </swell-select>`,
          ),
        ),
      ),
      section(
        "Sizes",
        grid(
          ...SIZES.map((size) =>
            example(
              size === "medium" ? "Medium (default)" : name(size),
              html`<swell-select label="Country" value="CA" size=${size}>
                ${countries()}
              </swell-select>`,
            ),
          ),
        ),
      ),
      section(
        "States",
        grid(
          example(
            "Placeholder",
            html`<swell-select label="Country" placeholder="Select a country">
              ${countries()}
            </swell-select>`,
          ),
          example(
            "With a hint",
            html`<swell-select
              label="Country"
              value="GB"
              hint="We ship to these countries."
            >
              ${countries()}
            </swell-select>`,
          ),
          example(
            "Invalid with an error",
            html`<swell-select
              label="Country"
              placeholder="Select a country"
              error="Choose a country."
              invalid
              required
            >
              ${countries()}
            </swell-select>`,
          ),
          example(
            "Disabled",
            html`<swell-select label="Country" value="DE" disabled>
              ${countries()}
            </swell-select>`,
          ),
          example(
            "Optional marker",
            html`<swell-select label="Country" optional="(optional)">
              ${countries()}
            </swell-select>`,
          ),
        ),
      ),
      section(
        "With icons",
        grid(
          example(
            "Flags at the start, hints on options",
            html`<swell-select label="Ship to" value="CA"
              >${flagged()}</swell-select
            >`,
          ),
        ),
      ),
    ),
};

const openList = () => html`
  <div style="max-width: 360px; min-height: 320px">
    <swell-select label="Ship to" value="CA">${flagged()}</swell-select>
  </div>
`;

/** Opens the select of the theme with index `theme`, or of the last one when the story draws fewer. */
const openIn =
  (theme: number) =>
  ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const selects = canvasElement.querySelectorAll("swell-select");
    const select = selects[Math.min(theme, selects.length - 1)];
    (select?.shadowRoot?.querySelector(".field") as HTMLElement).click();
  };

export const Open: Story = {
  parameters: { controls: { disable: true }, swellTheme: "light" },
  render: openList,
  play: openIn(0),
};

export const OpenDark: Story = {
  name: "Open dark",
  parameters: { controls: { disable: true }, swellTheme: "dark" },
  render: openList,
  play: openIn(1),
};

export const LabelAbove: Story = {
  name: "Label above",
  parameters: {
    controls: { disable: true },
    docs: { story: { inline: false, iframeHeight: 420 } },
    swellConfig: { field: { label: { position: "above" } } },
  },
  render: () => html`
    <div style="display: grid; gap: 24px; max-width: 360px">
      <swell-select label="Country">${countries()}</swell-select>
      <swell-select label="Country" value="US">${countries()}</swell-select>
      <swell-select label="Country" value="US" appearance="filled">
        ${countries()}
      </swell-select>
      <swell-select label="Country" value="US" appearance="underline">
        ${countries()}
      </swell-select>
    </div>
  `,
};
