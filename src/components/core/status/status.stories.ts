import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing } from "lit";
import { expect, userEvent, waitFor, within } from "storybook/test";
import "../button/button.ts";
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
    const region = (status: Element | null) =>
      status?.shadowRoot?.querySelector('[part="message"]');
    const role = (status: Element | null) =>
      region(status)?.getAttribute("role");
    await userEvent.click(canvas.getByText("Change the message"));
    const kept = light.querySelector("[data-kept]");
    await expect(kept).toHaveTextContent(UPDATES[0] as string);
    await expect(role(kept)).toBe("status");
    await userEvent.click(canvas.getByText("Show an error"));
    await expect(added).toHaveTextContent("Your card was declined.");
    await expect(role(added.firstElementChild)).toBe("alert");
    await userEvent.click(canvas.getByText("Show a confirmation"));
    await expect(added).toHaveTextContent("Your order was placed.");
    await expect(role(added.firstElementChild)).toBe("status");
    await waitFor(() =>
      expect(
        region(added.firstElementChild)?.querySelector("slot"),
      ).toBeTruthy(),
    );
    await userEvent.click(canvas.getByText("Clear"));
    await expect(added.childElementCount).toBe(0);
  },
};
