import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing, svg } from "lit";
import { example, grid, section, sections } from "../../../stories/sections.ts";
import { tokensMarkdown } from "../../../stories/tokens.ts";
import "../input/input.ts";
import "../text/text.ts";
import "./radio-option.ts";
import "./radio.ts";
import tokens from "./tokens.json";

interface Args {
  appearance: "plain" | "outline" | "segmented";
  label: string;
  hint: string;
  error: string;
  value: string;
  invalid: boolean;
  required: boolean;
  disabled: boolean;
}

/** An outline icon from the prototype, decorative. */
const icon = (paths: string[]) => html`
  <svg
    slot="start"
    aria-hidden="true"
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    ${paths.map((d) => svg`<path d=${d}></path>`)}
  </svg>
`;

const truck = () =>
  icon([
    "M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2",
    "M15 18H9",
    "M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14",
    "M5 18a2 2 0 1 0 4 0a2 2 0 1 0-4 0",
    "M15 18a2 2 0 1 0 4 0a2 2 0 1 0-4 0",
  ]);
const store = () =>
  icon(["M3 9l1.5-5h15L21 9", "M4 9v11h16V9", "M9 20v-6h6v6"]);
const locker = () => icon(["M4 4h16v16H4z", "M12 4v16", "M8 10h1", "M15 10h1"]);

const fulfillment = () => html`
  <swell-radio-option value="ship">${truck()}Shipping</swell-radio-option>
  <swell-radio-option value="pickup">${store()}Pickup</swell-radio-option>
`;

/** A payment logo drawn as a badge, so the stories need no network. */
const logo = (text: string, background: string, foreground: string) => html`
  <span
    slot="start"
    aria-hidden="true"
    style="display: grid; place-items: center; min-width: 40px; height: 24px; padding: 0 6px; border-radius: 4px; font: 800 11px/1 sans-serif; background: ${background}; color: ${foreground}"
    >${text}</span
  >
`;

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
  parameters: {
    docs: {
      description: {
        component: `A radio group: a question with one answer, chosen from its \`<swell-radio-option>\` children. It holds the choice and takes part in its form.\n\n${tokensMarkdown(tokens)}`,
      },
    },
  },
};

export default meta;

type Story = StoryObj<Args>;

export const Playground: Story = {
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
    appearance: {
      control: "inline-radio",
      options: ["plain", "outline", "segmented"],
    },
    value: {
      control: "inline-radio",
      options: ["", "standard", "express", "overnight"],
    },
  },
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
        .value=${value}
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
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "Plain",
        grid(
          example(
            "Chosen",
            html`<swell-radio label="Delivery" value="standard"
              >${rates()}</swell-radio
            >`,
          ),
          example(
            "Nothing chosen, with a hint",
            html`<swell-radio label="Delivery" hint="Nothing is chosen yet.">
              ${rates()}
            </swell-radio>`,
          ),
        ),
      ),
      section(
        "Outline",
        grid(
          example(
            "Delivery rates, the price at the end",
            html`<swell-radio
              label="Delivery"
              value="standard"
              appearance="outline"
            >
              ${rates()}
            </swell-radio>`,
          ),
          example(
            "Saved addresses with hints",
            html`<swell-radio label="Ship to" value="home" appearance="outline">
              ${addresses()}
            </swell-radio>`,
          ),
          example(
            "Payment with details",
            html`<swell-radio label="Payment" value="card" appearance="outline">
              ${payments()}
            </swell-radio>`,
          ),
          example(
            "Payment logos at the start",
            html`<swell-radio
              label="Pay with"
              value="card"
              appearance="outline"
            >
              <swell-radio-option value="card">
                ${logo("VISA", "#1a1f71", "#ffffff")}Card ending in 4242
                <span slot="end">04/27</span>
              </swell-radio-option>
              <swell-radio-option value="paypal">
                ${logo("PayPal", "#ffc439", "#0b2a6b")}PayPal
              </swell-radio-option>
            </swell-radio>`,
          ),
        ),
      ),
      section(
        "States",
        grid(
          example(
            "Plain · invalid with an error",
            html`<swell-radio
              label="Delivery"
              error="Choose a delivery method."
              invalid
              required
            >
              ${rates()}
            </swell-radio>`,
          ),
          example(
            "Plain · disabled",
            html`<swell-radio label="Delivery" value="express" disabled>
              ${rates()}
            </swell-radio>`,
          ),
          example(
            "Outline · invalid with an error",
            html`<swell-radio
              label="Delivery"
              error="Choose a delivery method."
              invalid
              appearance="outline"
            >
              ${rates()}
            </swell-radio>`,
          ),
          example(
            "Outline · disabled",
            html`<swell-radio
              label="Delivery"
              value="express"
              appearance="outline"
              disabled
            >
              ${rates()}
            </swell-radio>`,
          ),
        ),
      ),
    ),
};

export const IndicatorAtTheEnd: Story = {
  parameters: {
    controls: { disable: true },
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

export const Segmented: Story = {
  parameters: { controls: { disable: true } },
  render: () => html`
    <div style="display: grid; gap: 32px; max-width: 420px">
      <swell-radio label="Delivery method" value="ship" appearance="segmented">
        ${fulfillment()}
      </swell-radio>
      <swell-radio
        label="Delivery method"
        value="locker"
        appearance="segmented"
      >
        <swell-radio-option value="ship">${truck()}Shipping</swell-radio-option>
        <swell-radio-option value="pickup" disabled>
          ${store()}Pickup
        </swell-radio-option>
        <swell-radio-option value="locker"
          >${locker()}Locker</swell-radio-option
        >
      </swell-radio>
      <swell-radio
        label="Delivery method"
        error="Choose a delivery method."
        invalid
        appearance="segmented"
      >
        ${fulfillment()}
      </swell-radio>
      <swell-radio
        label="Delivery method"
        value="pickup"
        appearance="segmented"
        disabled
      >
        ${fulfillment()}
      </swell-radio>
    </div>
  `,
};
