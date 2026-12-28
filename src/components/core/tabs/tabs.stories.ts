import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing } from "lit";
import { inArea } from "../../../stories/area.ts";
import {
  example,
  section,
  sections,
  SIZE_CONTROL,
  stack,
} from "../../../stories/sections.ts";
import "../card/card.ts";
import "../input/input.ts";
import "../link/link.ts";
import "../text/text.ts";
import "./tab.ts";
import "./tabs.ts";

interface Args {
  appearance: "" | "underline" | "segmented" | "steps";
  size: "xsmall" | "small" | "medium" | "large" | "xlarge";
  orientation: "horizontal" | "vertical";
  value: string;
}

const meta: Meta<Args> = {
  title: "Core/Tabs",
  component: "swell-tabs",
};

export default meta;

type Story = StoryObj<Args>;

const column = "width: 360px";

const account = html`
  <swell-tab value="in" label="Sign in">
    <swell-input label="Email" type="email"></swell-input>
  </swell-tab>
  <swell-tab value="up" label="Create account">
    <swell-input label="Password" type="password"></swell-input>
  </swell-tab>
`;

const checkout = html`
  <swell-tab value="contact" label="Contact" done>
    <swell-text>anna@example.com</swell-text>
  </swell-tab>
  <swell-tab value="delivery" label="Delivery">
    <swell-input label="Address"></swell-input>
  </swell-tab>
  <swell-tab value="payment" label="Payment" disabled>
    <swell-text>Card, PayPal or Klarna.</swell-text>
  </swell-tab>
`;

export const Playground: Story = {
  args: {
    appearance: "",
    size: "medium",
    orientation: "horizontal",
    value: "",
  },
  argTypes: {
    appearance: {
      control: {
        type: "inline-radio",
        labels: { "": "underline (default)" },
      },
      options: ["", "segmented", "steps"],
    },
    size: SIZE_CONTROL,
    orientation: {
      control: {
        type: "inline-radio",
        labels: { horizontal: "horizontal (default)" },
      },
      options: ["horizontal", "vertical"],
      description: "Vertical draws steps only.",
      if: { arg: "appearance", eq: "steps" },
    },
    value: { description: "The value of the chosen tab: `in` or `up`." },
  },
  render: ({ appearance, size, orientation, value }) =>
    html`<swell-tabs
      aria-label="Account"
      appearance=${appearance || nothing}
      orientation=${orientation}
      size=${size}
      value=${value || nothing}
      style=${column}
      >${account}</swell-tabs
    >`,
};

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "Appearances",
        stack(
          example(
            "Underline (default)",
            html`<swell-tabs aria-label="Account" style=${column}
              >${account}</swell-tabs
            >`,
          ),
          example(
            "Segmented",
            html`<swell-tabs
              aria-label="Account"
              appearance="segmented"
              style=${column}
              >${account}</swell-tabs
            >`,
          ),
          example(
            "Steps",
            html`<swell-tabs
              aria-label="Checkout"
              appearance="steps"
              done-label="Completed"
              value="delivery"
              style="width: min(420px, 100vw - 48px)"
              >${checkout}</swell-tabs
            >`,
          ),
        ),
        "Underlined and segmented tabs are chosen as the arrows move; steps with Enter or Space. A done step shows a check and fills the line to the next one; a disabled step can't be chosen yet.",
      ),
      section(
        "Counts",
        stack(
          ...["underline", "segmented"].map((appearance) =>
            example(
              appearance === "underline" ? "Underline" : "Segmented",
              html`<swell-tabs
                aria-label="Orders"
                appearance=${appearance}
                style=${column}
              >
                <swell-tab value="open" label="Open" count="12"></swell-tab>
                <swell-tab value="late" label="Late" count="3"></swell-tab>
                <swell-tab value="done" label="Done"></swell-tab>
              </swell-tabs>`,
            ),
          ),
        ),
        "count is a quiet number after the label, and part of the tab's name.",
      ),
      section(
        "Vertical steps",
        stack(
          example(
            "A checkout",
            html`<swell-tabs
              aria-label="Checkout"
              appearance="steps"
              done-label="Completed"
              orientation="vertical"
              value="delivery"
              style="width: min(420px, 100vw - 48px)"
            >
              <swell-tab value="contact" label="Contact" done>
                <swell-text slot="summary">anna@example.com</swell-text>
                <swell-link slot="end" appearance="plain">Change</swell-link>
                <swell-input label="Email" type="email"></swell-input>
              </swell-tab>
              <swell-tab value="delivery" label="Delivery">
                <swell-input label="Address"></swell-input>
              </swell-tab>
              <swell-tab value="payment" label="Payment" disabled>
                <swell-card slot="summary" appearance="filled"
                  ><swell-text variant="secondary"
                    >Card, PayPal or Klarna</swell-text
                  ></swell-card
                >
                <swell-input label="Card number"></swell-input>
              </swell-tab>
            </swell-tabs>`,
          ),
        ),
        "Each step is a heading with a button that opens it; a closed step shows its summary, and the end slot holds the host's action beside the heading, such as Change.",
      ),
      section(
        "A host's measures",
        stack(
          example(
            "Padded underlined tabs",
            inArea(
              "tabs-padded",
              {
                components: {
                  tabs: {
                    height: "36px",
                    padding: "12px",
                    gap: "2px",
                    indicator: { inset: "6px" },
                  },
                },
              },
              html`<swell-tabs aria-label="Account" style=${column}
                >${account}</swell-tabs
              >`,
            ),
          ),
        ),
        "An area of the page configured on its own: tabs.height, tabs.padding and tabs.gap, and tabs.indicator.inset, which the first tab's line leaves out to start with the line under the list.",
      ),
    ),
};

/** A press on the locked Payment step acts as Continue: the host checks the open step, then marks it done and opens the next one. */
export const LockedStep: Story = {
  name: "Locked step",
  parameters: { controls: { disable: true } },
  render: () => {
    const onRequest = (event: CustomEvent<{ value: string }>) => {
      const tabs = event.currentTarget as HTMLElement & { value: string };
      const next = tabs.querySelector<HTMLElement & { disabled: boolean }>(
        `swell-tab[value="${event.detail.value}"]`,
      );
      if (!next?.disabled) return;
      const open = tabs.querySelector(
        `swell-tab[value="${tabs.value}"]`,
      ) as HTMLElement;
      const address = open.querySelector("swell-input") as HTMLElement & {
        value: string;
        invalid: boolean;
      };
      address.invalid = !address.value.trim();
      if (address.invalid) return;
      open.toggleAttribute("done", true);
      next.disabled = false;
      tabs.value = event.detail.value;
    };
    return html`<swell-tabs
      aria-label="Checkout"
      appearance="steps"
      value="delivery"
      style="width: min(420px, 100%)"
      @request=${onRequest}
      ><swell-tab value="contact" label="Contact" done>
        <swell-text>anna@example.com</swell-text>
      </swell-tab>
      <swell-tab value="delivery" label="Delivery">
        <swell-input label="Address" error="Enter an address."></swell-input>
      </swell-tab>
      <swell-tab value="payment" label="Payment" disabled>
        <swell-text>Card, PayPal or Klarna.</swell-text>
      </swell-tab></swell-tabs
    >`;
  },
};
