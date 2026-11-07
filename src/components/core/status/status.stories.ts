import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing } from "lit";
import "./status.ts";

interface Args {
  message: string;
  type: "" | "danger" | "success" | "warning";
  appearance: "" | "filled" | "outline" | "plain";
}

const meta: Meta<Args> = {
  title: "Core/Status",
  component: "swell-status",
  args: { message: "Your card was declined.", type: "danger", appearance: "" },
  argTypes: {
    type: {
      control: { type: "inline-radio", labels: { "": "none" } },
      options: ["", "danger", "success", "warning"],
    },
    appearance: {
      control: { type: "inline-radio", labels: { "": "default" } },
      options: ["", "filled", "outline", "plain"],
    },
  },
};

export default meta;

type Story = StoryObj<Args>;

export const Playground: Story = {
  render: ({ message, type, appearance }) => html`
    <swell-status type=${type || nothing} appearance=${appearance || nothing}
      >${message}</swell-status
    >
  `,
};

const MESSAGES = {
  danger: "Your card was declined.",
  success: "Your address was saved.",
  warning: "Only 2 items left in stock.",
  "": "Delivery takes 3–5 business days.",
} as const;

export const Overview: Story = {
  render: () => html`
    <div style="display: grid; gap: 12px">
      ${(["filled", "outline", "plain"] as const).map((appearance) =>
        (["danger", "success", "warning", ""] as const).map(
          (type) => html`
            <swell-status type=${type || nothing} appearance=${appearance}
              >${MESSAGES[type]}</swell-status
            >
          `,
        ),
      )}
    </div>
  `,
};
