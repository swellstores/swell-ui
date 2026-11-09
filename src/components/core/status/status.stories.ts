import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing } from "lit";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { search, user } from "../../../stories/icons.ts";
import { example, grid, section, sections } from "../../../stories/sections.ts";
import "../button/button.ts";
import "./status.ts";

interface Args {
  text: string;
  type: "" | "danger" | "success" | "warning";
  appearance: "" | "filled" | "outline" | "plain" | "quiet";
  size: "xsmall" | "small" | "medium" | "large" | "xlarge";
}

const meta: Meta<Args> = {
  title: "Core/Status",
  component: "swell-status",
};

export default meta;

type Story = StoryObj<Args>;

const SIZES = ["xsmall", "small", "medium", "large", "xlarge"];

const name = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

export const Playground: Story = {
  args: {
    text: "Your card was declined.",
    type: "danger",
    appearance: "",
    size: "medium",
  },
  argTypes: {
    size: {
      control: { type: "inline-radio", labels: { medium: "medium (default)" } },
      options: SIZES,
    },
    type: {
      control: { type: "inline-radio", labels: { "": "none (default)" } },
      options: ["", "danger", "success", "warning"],
    },
    appearance: {
      control: { type: "inline-radio", labels: { "": "filled (default)" } },
      options: ["", "outline", "plain", "quiet"],
    },
  },
  render: ({ text, type, appearance, size }) => html`
    <swell-status
      type=${type || nothing}
      appearance=${appearance || nothing}
      size=${size}
      >${text}</swell-status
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
      section(
        "Sizes",
        grid(
          ...SIZES.map((size) =>
            example(
              size === "medium" ? "Medium (default)" : name(size),
              html`<div style="display: grid; gap: 12px">
                <swell-status type="success" size=${size}
                  >Your address was saved.</swell-status
                >
                <swell-status appearance="plain" type="danger" size=${size}
                  >Check the 2 highlighted fields.</swell-status
                >
              </div>`,
            ),
          ),
        ),
        "The text, padding and icon follow the text of the size; a plain message takes the text of a field error at that size.",
      ),
      section(
        "Start icon",
        grid(
          example(
            "Without a type",
            html`<swell-status
              >${user("start")}Sign in to use your saved
              addresses.</swell-status
            >`,
          ),
          example(
            "Danger",
            html`<swell-status type="danger"
              >${search("start")}We couldn't find this address.</swell-status
            >`,
          ),
        ),
        "The host's icon replaces the type's icon and takes the type's color; without a type it takes the text color.",
      ),
      section(
        "Quiet",
        grid(
          example(
            "Note",
            html`<swell-status appearance="quiet"
              >Enter your address to see delivery dates.</swell-status
            >`,
          ),
        ),
        "A note in the quiet palette, without a border or the type's icon; it comes from the appearance attribute only.",
      ),
      section(
        "Error summary",
        grid(
          example(
            "Plain danger above Pay",
            html`<div style="display: grid; gap: 12px">
              <swell-status appearance="plain" type="danger"
                >Check the 2 highlighted fields.</swell-status
              ><swell-button size="large">Pay $123.18</swell-button>
            </div>`,
          ),
        ),
        "A plain message takes the font of a field error; only a danger message colors its text.",
      ),
      section(
        "With an action",
        grid(
          example(
            "End button",
            html`<swell-status
              >${user("start")}Have an account? Sign in for faster
              checkout.<swell-button slot="end" size="xsmall" type="button"
                >Sign in</swell-button
              ></swell-status
            >`,
          ),
        ),
        "An action in the end slot sits at the end of the row, and the message centers on it; screen readers announce the message without it.",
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
