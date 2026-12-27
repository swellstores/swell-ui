import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import { BRANDS } from "../../../stories/brands.ts";
import { example, grid, section, sections } from "../../../stories/sections.ts";
import "../button/button.ts";
import type { SwellToast } from "./toast.ts";
import "./toast.ts";

interface Args {
  message: string;
  type: "" | "success" | "warning" | "danger";
  duration: number;
  action: string;
  "close-label": string;
}

const meta: Meta<Args> = {
  title: "Core/Toast",
  component: "swell-toast",
};

export default meta;

type Story = StoryObj<Args>;

const show =
  (...message: Parameters<SwellToast["show"]>) =>
  (event: Event) =>
    (event.currentTarget as Element)
      .closest(".theme")
      ?.querySelector<SwellToast>("swell-toast")
      ?.show(...message);

const button = (label: string, press: (event: Event) => void) =>
  html`<swell-button
    type="button"
    size="small"
    variant="secondary"
    @click=${press}
    >${label}</swell-button
  >`;

export const Playground: Story = {
  args: {
    message: "Booking added",
    type: "success",
    duration: 5000,
    action: "",
    "close-label": "Close",
  },
  argTypes: {
    message: { description: "The text passed to `show()`." },
    type: {
      description: "What the message means: its icon and how it is announced.",
      control: { type: "inline-radio", labels: { "": "none (default)" } },
      options: ["", "success", "warning", "danger"],
    },
    duration: {
      description: "How long the message stays, in ms; 0 keeps it.",
      control: "number",
    },
    action: { description: "The label of a button after the message." },
  },
  parameters: { docs: { story: { inline: false, iframeHeight: 240 } } },
  render: ({
    message,
    type,
    duration,
    action,
    "close-label": closeLabel,
  }) => html`
    ${button(
      "Show the message",
      show(message, {
        type: type || undefined,
        duration,
        action: action ? { label: action, onClick: () => {} } : undefined,
      }),
    )}
    <swell-toast close-label=${closeLabel}></swell-toast>
  `,
};

const LONG =
  "The import skipped 14 of 1,240 rows, since their SKU isn't in the catalog: check the file's first column and import it again.";

export const Overview: Story = {
  parameters: {
    controls: { disable: true },
    docs: { story: { inline: false, iframeHeight: 420 } },
  },
  render: () => html`
    ${sections(
      section(
        "Types",
        grid(
          example("None", button("Show", show("Link copied"))),
          example(
            "Success",
            button("Show", show("Booking added", { type: "success" })),
          ),
          example(
            "Warning",
            button("Show", show("Stock is low", { type: "warning" })),
          ),
          example(
            "Danger",
            button(
              "Show",
              show("The booking couldn't be saved.", { type: "danger" }),
            ),
          ),
        ),
        "A message goes after 5 seconds; a danger stays until it is closed.",
      ),
      section(
        "Content",
        grid(
          example(
            "With an action",
            button(
              "Show",
              show("Booking deleted", {
                action: { label: "Undo", onClick: () => {} },
              }),
            ),
          ),
          example(
            "Long",
            button("Show", show(LONG, { type: "warning", duration: 0 })),
          ),
        ),
      ),
    )}
    <swell-toast></swell-toast>
  `,
};

/** Shows three messages that stay, as a story's picture needs. */
const showAll = ({ canvasElement }: { canvasElement: HTMLElement }) => {
  const toast = canvasElement.querySelector<SwellToast>("swell-toast");
  toast?.show(LONG, { type: "warning", duration: 0 });
  toast?.show("The booking couldn't be saved.", { type: "danger" });
  toast?.show("Booking deleted", {
    type: "success",
    duration: 0,
    action: { label: "Undo", onClick: () => {} },
  });
};

const open = (parameters: Record<string, unknown> = {}): Story => ({
  parameters: {
    controls: { disable: true },
    docs: { story: { inline: false, iframeHeight: 320 } },
    swellTheme: "light",
    ...parameters,
  },
  render: () =>
    html`<div style="min-height: 280px"></div>
      <swell-toast></swell-toast>`,
  play: showAll,
});

export const Open = open();

export const OpenDark: Story = {
  ...open({ swellTheme: "dark" }),
  name: "Open dark",
};

export const RightToLeft: Story = {
  ...open(),
  name: "Right to left",
  globals: { direction: "rtl" },
};

export const Dashboard = open({ swellConfig: BRANDS.dashboard });

export const DashboardDark: Story = {
  ...open({ swellConfig: BRANDS.dashboard, swellTheme: "dark" }),
  name: "Dashboard dark",
};
