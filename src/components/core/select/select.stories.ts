import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing } from "lit";
import "./select-option.ts";
import "./select.ts";

interface Args {
  appearance: "outline" | "filled" | "underline";
  size: "small" | "medium" | "large";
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
      control: "inline-radio",
      options: ["outline", "filled", "underline"],
    },
    size: { control: "inline-radio", options: ["small", "medium", "large"] },
    value: { control: "inline-radio", options: ["", "US", "CA", "GB", "DE"] },
  },
};

export default meta;

type Story = StoryObj<Args>;

export const Playground: Story = {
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

export const Overview: Story = {
  render: () => html`
    <div style="display: grid; gap: 24px; max-width: 360px">
      <swell-select label="Outline" value="US">${countries()}</swell-select>
      <swell-select label="Filled" value="US" appearance="filled">
        ${countries()}
      </swell-select>
      <swell-select label="Underline" value="US" appearance="underline">
        ${countries()}
      </swell-select>
      <swell-select label="Small" value="CA" size="small">
        ${countries()}
      </swell-select>
      <swell-select label="Large" value="CA" size="large">
        ${countries()}
      </swell-select>
      <swell-select label="Country" placeholder="Select a country">
        ${countries()}
      </swell-select>
      <swell-select
        label="Country"
        value="GB"
        hint="We ship to these countries."
      >
        ${countries()}
      </swell-select>
      <swell-select
        label="Country"
        placeholder="Select a country"
        error="Choose a country."
        invalid
        required
      >
        ${countries()}
      </swell-select>
      <swell-select label="Disabled" value="DE" disabled>
        ${countries()}
      </swell-select>
      <swell-select label="With flags" value="CA">${flagged()}</swell-select>
    </div>
  `,
};

const openList = () => html`
  <div style="max-width: 360px; min-height: 320px">
    <swell-select label="Ship to" value="CA">${flagged()}</swell-select>
  </div>
`;

/** Opens the select of one theme: the decorator shows both, and one open list closes the other. */
const openIn =
  (theme: number) =>
  ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const select = canvasElement.querySelectorAll("swell-select")[theme];
    (select?.shadowRoot?.querySelector(".field") as HTMLElement).click();
  };

export const Open: Story = { render: openList, play: openIn(0) };

export const OpenDark: Story = { render: openList, play: openIn(1) };

export const FloatingLabel: Story = {
  parameters: {
    swellConfig: { control: { field: { label: { position: "floating" } } } },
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
