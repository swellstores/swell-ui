import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing } from "lit";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { example, grid, section, sections } from "../../../stories/sections.ts";
import { tokensMarkdown } from "../../../stories/tokens.ts";
import "../button/button.ts";
import "./status.ts";
import tokens from "./tokens.json";

interface Args {
  message: string;
  type: "" | "danger" | "success" | "warning";
  appearance: "" | "filled" | "outline" | "plain";
}

const meta: Meta<Args> = {
  title: "Core/Status",
  component: "swell-status",
  parameters: {
    docs: {
      description: {
        component: `A status message: an error, a success or a warning. Screen readers announce it when it is added after the page has loaded and when its text or type changes: each message goes into a fresh visually hidden region, an alert for danger and a status otherwise.\n\n${tokensMarkdown(tokens)}`,
      },
    },
  },
};

export default meta;

type Story = StoryObj<Args>;

export const Playground: Story = {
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

const TYPES = {
  danger: "Danger",
  success: "Success",
  warning: "Warning",
  "": "Without a type",
} as const;

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      ...(
        [
          ["filled", "Filled"],
          ["outline", "Outline"],
          ["plain", "Plain"],
        ] as const
      ).map(([appearance, title]) =>
        section(
          title,
          grid(
            ...(["danger", "success", "warning", ""] as const).map((type) =>
              example(
                TYPES[type],
                html`<swell-status
                  type=${type || nothing}
                  appearance=${appearance}
                  >${MESSAGES[type]}</swell-status
                >`,
              ),
            ),
          ),
        ),
      ),
    ),
};

const UPDATES = [
  "Your promo code was applied.",
  "Shipping changed to Express.",
  "Your address was saved.",
];

/** The pane of the story that holds the pressed button. */
const pane = (event: Event) =>
  (event.currentTarget as HTMLElement).closest("[data-live]") as HTMLElement;

function changeMessage(event: Event) {
  const status = pane(event).querySelector("[data-kept]") as HTMLElement;
  const next = (Number(status.dataset.step ?? -1) + 1) % UPDATES.length;
  status.dataset.step = String(next);
  status.textContent = UPDATES[next] ?? "";
}

const show =
  (type: "danger" | "success", message: string) => (event: Event) => {
    const status = document.createElement("swell-status");
    status.setAttribute("type", type);
    status.textContent = message;
    (pane(event).querySelector("[data-added]") as HTMLElement).replaceChildren(
      status,
    );
  };

function clear(event: Event) {
  (pane(event).querySelector("[data-added]") as HTMLElement).replaceChildren();
}

/**
 * Checks that screen readers announce status messages:
 * a message that stays on the page and changes its text, and messages added with their text.
 */
export const Live: Story = {
  parameters: { controls: { disable: true } },
  render: () => html`
    <div data-live style="display: grid; gap: 16px">
      <swell-status data-kept>Delivery takes 3–5 business days.</swell-status>
      <div style="display: flex; flex-wrap: wrap; gap: 8px">
        <swell-button variant="secondary" type="button" @click=${changeMessage}
          >Change the message</swell-button
        >
        <swell-button
          variant="secondary"
          type="button"
          @click=${show("danger", "Your card was declined.")}
          >Show an error</swell-button
        >
        <swell-button
          variant="secondary"
          type="button"
          @click=${show("success", "Your order was placed.")}
          >Show a confirmation</swell-button
        >
        <swell-button
          variant="secondary"
          appearance="plain"
          type="button"
          @click=${clear}
          >Clear</swell-button
        >
      </div>
      <div data-added style="display: grid; gap: 8px"></div>
    </div>
  `,
  play: async ({ canvasElement }) => {
    const light = canvasElement.querySelector("[data-live]") as HTMLElement;
    const canvas = within(light);
    const added = light.querySelector("[data-added]") as HTMLElement;
    /** Waits until `status` announces `text` with `role`. */
    const announced = (status: Element | null, role: string, text: string) =>
      waitFor(async () => {
        const region = status?.shadowRoot?.querySelector(".announcement");
        await expect(region?.getAttribute("role")).toBe(role);
        await expect(region?.textContent).toBe(text);
      });
    await userEvent.click(canvas.getByText("Change the message"));
    await announced(
      light.querySelector("[data-kept]"),
      "status",
      UPDATES[0] as string,
    );
    await userEvent.click(canvas.getByText("Show an error"));
    await announced(
      added.firstElementChild,
      "alert",
      "Your card was declined.",
    );
    await userEvent.click(canvas.getByText("Show a confirmation"));
    await announced(
      added.firstElementChild,
      "status",
      "Your order was placed.",
    );
    await userEvent.click(canvas.getByText("Clear"));
    await expect(added.childElementCount).toBe(0);
  },
};
