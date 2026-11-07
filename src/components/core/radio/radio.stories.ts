import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing } from "lit";
import "../input/input.ts";
import "../text/text.ts";
import "./radio-option.ts";
import "./radio.ts";

interface Args {
  appearance: "plain" | "outline";
  label: string;
  hint: string;
  error: string;
  value: string;
  invalid: boolean;
  required: boolean;
  disabled: boolean;
}

const rates = () => html`
  <swell-radio-option value="standard" hint="5–7 business days">
    Standard<span slot="end">$5.00</span>
  </swell-radio-option>
  <swell-radio-option value="express" hint="2–3 business days">
    Express<span slot="end">$12.00</span>
  </swell-radio-option>
  <swell-radio-option value="overnight" hint="Order by 2 pm" disabled>
    Overnight<span slot="end">$24.00</span>
  </swell-radio-option>
`;

const addresses = () => html`
  <swell-radio-option
    value="home"
    hint="148 Mission St, San Francisco, CA 94105"
  >
    Home
  </swell-radio-option>
  <swell-radio-option
    value="office"
    hint="500 Howard St, San Francisco, CA 94105"
  >
    Office
  </swell-radio-option>
`;

const payments = () => html`
  <swell-radio-option value="card">
    Card<span slot="end">Visa · Mastercard · Amex</span>
    <div slot="details" style="display: grid; gap: 12px">
      <swell-input
        label="Card number"
        autocomplete="cc-number"
        inputmode="numeric"
      ></swell-input>
      <swell-input
        label="Expiry"
        placeholder="MM / YY"
        autocomplete="cc-exp"
      ></swell-input>
    </div>
  </swell-radio-option>
  <swell-radio-option value="paypal">
    PayPal
    <swell-text slot="details" variant="secondary">
      You'll finish paying on the PayPal site.
    </swell-text>
  </swell-radio-option>
  <swell-radio-option value="bank">Bank transfer</swell-radio-option>
`;

const meta: Meta<Args> = {
  title: "Core/Radio",
  component: "swell-radio",
  args: {
    appearance: "outline",
    label: "Delivery",
    hint: "",
    error: "Choose a delivery method.",
    value: "standard",
    invalid: false,
    required: false,
    disabled: false,
  },
  argTypes: {
    appearance: { control: "inline-radio", options: ["plain", "outline"] },
    value: {
      control: "inline-radio",
      options: ["", "standard", "express", "overnight"],
    },
  },
};

export default meta;

type Story = StoryObj<Args>;

export const Playground: Story = {
  render: ({
    appearance,
    label,
    hint,
    error,
    value,
    invalid,
    required,
    disabled,
  }) => html`
    <div style="max-width: 420px">
      <swell-radio
        appearance=${appearance}
        label=${label}
        hint=${hint || nothing}
        error=${error || nothing}
        value=${value || nothing}
        ?invalid=${invalid}
        ?required=${required}
        ?disabled=${disabled}
      >
        ${rates()}
      </swell-radio>
    </div>
  `,
};

export const Overview: Story = {
  render: () => html`
    <div style="display: grid; gap: 32px; max-width: 420px">
      <swell-radio label="Delivery" value="standard">${rates()}</swell-radio>
      <swell-radio label="Delivery" hint="Nothing is chosen yet.">
        ${rates()}
      </swell-radio>
      <swell-radio
        label="Delivery"
        error="Choose a delivery method."
        invalid
        required
      >
        ${rates()}
      </swell-radio>
      <swell-radio label="Delivery" value="express" disabled>
        ${rates()}
      </swell-radio>
      <swell-radio label="Delivery" value="standard" appearance="outline">
        ${rates()}
      </swell-radio>
      <swell-radio label="Ship to" value="home" appearance="outline">
        ${addresses()}
      </swell-radio>
      <swell-radio label="Payment" value="card" appearance="outline">
        ${payments()}
      </swell-radio>
      <swell-radio
        label="Delivery"
        error="Choose a delivery method."
        invalid
        appearance="outline"
      >
        ${rates()}
      </swell-radio>
      <swell-radio
        label="Delivery"
        value="express"
        appearance="outline"
        disabled
      >
        ${rates()}
      </swell-radio>
    </div>
  `,
};

export const IndicatorAtTheEnd: Story = {
  parameters: {
    swellConfig: {
      components: { radio: { indicator: { position: "end" } } },
    },
  },
  render: () => html`
    <div style="display: grid; gap: 32px; max-width: 420px">
      <swell-radio label="Delivery" value="standard" appearance="outline">
        ${rates()}
      </swell-radio>
      <swell-radio label="Payment" value="card" appearance="outline">
        ${payments()}
      </swell-radio>
      <swell-radio label="Delivery" value="standard">${rates()}</swell-radio>
    </div>
  `,
};
