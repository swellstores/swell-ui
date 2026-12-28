import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing, type TemplateResult } from "lit";
import { BRANDS } from "../../../stories/brands.ts";
import { example, grid, section, sections } from "../../../stories/sections.ts";
import "../button/button.ts";
import "../checkbox/checkbox.ts";
import "../input/input.ts";
import "../link/link.ts";
import "../lookup/lookup-list.ts";
import "../lookup/lookup-option.ts";
import "../lookup/lookup.ts";
import "../popover/popover.ts";
import "../select/select-option.ts";
import "../select/select.ts";
import "../text/text.ts";
import "../textarea/textarea.ts";
import type { SwellToast } from "../toast/toast.ts";
import "../toast/toast.ts";
import type { SwellDialog } from "./dialog.ts";
import "./dialog.ts";

interface Args {
  heading: string;
  placement: "" | "side";
  size: "small" | "medium" | "large";
  persistent: boolean;
  "close-label": string;
}

const meta: Meta<Args> = {
  title: "Core/Dialog",
  component: "swell-dialog",
};

export default meta;

type Story = StoryObj<Args>;

/** Closes the dialog a button sits in, as a host's Cancel does. */
const close = (event: Event) =>
  (event.currentTarget as Element)
    .closest<SwellDialog>("swell-dialog")
    ?.close();

/** Opens the dialog after a button. */
const openNext = (event: Event) =>
  ((event.currentTarget as Element).nextElementSibling as SwellDialog).show();

const actions = (main: string, variant = "primary") => html`
  <swell-button
    slot="actions"
    type="button"
    variant="secondary"
    appearance="plain"
    @click=${close}
    >Cancel</swell-button
  >
  <swell-button slot="actions" type="button" variant=${variant} @click=${close}
    >${main}</swell-button
  >
`;

const fields = html`
  <div style="display: grid; gap: 16px">
    <swell-input label="Customer" autocomplete="off"></swell-input>
    <div
      style="display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 16px"
    >
      <swell-input label="Date" value="December 28"></swell-input>
      <swell-select label="Room" value="garden">
        <swell-select-option value="garden">Garden room</swell-select-option>
        <swell-select-option value="loft">Loft</swell-select-option>
        <swell-select-option value="studio">Studio</swell-select-option>
      </swell-select>
    </div>
    <swell-lookup label="City" autocomplete="off">
      <swell-lookup-list>
        <swell-lookup-option>Portland, OR</swell-lookup-option>
        <swell-lookup-option>Port Townsend, WA</swell-lookup-option>
      </swell-lookup-list>
    </swell-lookup>
    <swell-textarea label="Note" rows="2"></swell-textarea>
    <swell-popover aria-label="Cancellation policy">
      <swell-link slot="trigger" appearance="plain"
        >Cancellation policy</swell-link
      >
      <div style="width: 220px">Free until the day before.</div>
    </swell-popover>
  </div>
`;

const DETAILS = [
  ["Number", "#R-1042"],
  ["Customer", "Amélie Fontaine-Delacroix"],
  ["Item", "Road bike, 54 cm"],
  ["Received", "December 18, 2026"],
  ["Due", "December 30, 2026"],
  ["Cost", "$185.00"],
];

const details = html`
  <dl
    style="display: grid; grid-template-columns: max-content 1fr; gap: 12px 24px; margin: 0"
  >
    ${DETAILS.map(
      ([name, value]) => html`
        <dt style="color: var(--swell-color-muted)">${name}</dt>
        <dd style="margin: 0">${value}</dd>
      `,
    )}
  </dl>
`;

const paragraphs = (count: number) =>
  Array.from(
    { length: count },
    (_, index) =>
      html`<p style="margin: 0 0 12px">
        ${index + 1}. The studio keeps the deposit when a booking is canceled
        less than a day before it starts, and moves it to another day at no cost
        when it hears of it earlier.
      </p>`,
  );

const dialog = (
  heading: string,
  content: unknown,
  attributes: {
    placement?: string;
    size?: string;
    persistent?: boolean;
    closeLabel?: string;
  } = {},
) => html`
  <swell-dialog
    heading=${heading}
    placement=${attributes.placement || nothing}
    size=${attributes.size ?? nothing}
    close-label=${attributes.closeLabel ?? nothing}
    ?persistent=${attributes.persistent ?? false}
    >${content}</swell-dialog
  >
`;

const booking = (attributes = {}) =>
  dialog("New booking", html`${fields}${actions("Add booking")}`, attributes);

const question = html`
  <swell-dialog heading="Delete this booking?" size="small">
    Amélie Fontaine-Delacroix gets no message about it.
    ${actions("Delete booking", "destructive")}
  </swell-dialog>
`;

const opened = (label: string, content: TemplateResult) => html`
  <swell-button
    type="button"
    size="small"
    variant="secondary"
    @click=${openNext}
    >${label}</swell-button
  >${content}
`;

export const Playground: Story = {
  args: {
    heading: "New booking",
    placement: "",
    size: "medium",
    persistent: false,
    "close-label": "Close",
  },
  argTypes: {
    placement: {
      control: { type: "inline-radio", labels: { "": "middle (default)" } },
      options: ["", "side"],
    },
    size: {
      control: { type: "inline-radio", labels: { medium: "medium (default)" } },
      options: ["small", "medium", "large"],
    },
  },
  render: ({
    heading,
    placement,
    size,
    persistent,
    "close-label": closeLabel,
  }) =>
    opened(
      "Open the dialog",
      dialog(heading, html`${fields}${actions("Add booking")}`, {
        placement,
        size,
        persistent,
        closeLabel,
      }),
    ),
};

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "In the middle",
        grid(
          example("Small, a question", opened("Delete…", question)),
          example("Medium (default)", opened("New booking", booking())),
          example("Large", opened("New booking", booking({ size: "large" }))),
        ),
        "The first field takes the focus; the close button, Escape and a press outside close the dialog and give the focus back.",
      ),
      section(
        "At the side",
        grid(
          ...(["small", "medium", "large"] as const).map((size) =>
            example(
              size === "medium"
                ? "Medium (default)"
                : size === "small"
                  ? "Small"
                  : "Large",
              opened(
                "Repair #R-1042",
                dialog(
                  "Repair #R-1042",
                  html`${details}${actions("Mark ready")}`,
                  {
                    placement: "side",
                    size,
                  },
                ),
              ),
            ),
          ),
        ),
        "A panel at the end edge, for the details of a record beside its list.",
      ),
      section(
        "States",
        grid(
          example(
            "Persistent",
            opened("New booking", booking({ persistent: true })),
          ),
          example(
            "Long content",
            opened(
              "Policy",
              dialog(
                "Cancellation policy",
                html`${paragraphs(20)}${actions("Accept")}`,
              ),
            ),
          ),
          example(
            "Without actions",
            opened("Details", dialog("Repair #R-1042", details)),
          ),
        ),
        "Only the close button closes a persistent dialog. Long content scrolls between the heading and the actions.",
      ),
    ),
};

/** Opens the first dialog of a story. */
const openFirst = ({ canvasElement }: { canvasElement: HTMLElement }) =>
  canvasElement.querySelector("swell-dialog")?.show();

const open = (
  render: () => TemplateResult,
  parameters: Record<string, unknown> = {},
): Story => ({
  parameters: {
    controls: { disable: true },
    docs: { story: { inline: false, iframeHeight: 560 } },
    swellTheme: "light",
    ...parameters,
  },
  render,
  play: openFirst,
});

/** A page for a dialog to stand above. */
const over = (content: TemplateResult) => html`
  <div
    style="display: grid; gap: 16px; align-content: start; min-height: 480px"
  >
    <swell-text type="heading">Bookings</swell-text>
    <div>${opened("New booking", content)}</div>
    ${paragraphs(4)}
  </div>
`;

export const Form = open(() => over(booking()));

export const FormDark: Story = {
  ...open(() => over(booking()), { swellTheme: "dark" }),
  name: "Form dark",
};

export const Question = open(() => over(question));

export const Side = open(() =>
  over(
    dialog("Repair #R-1042", html`${details}${actions("Mark ready")}`, {
      placement: "side",
    }),
  ),
);

export const RightToLeft: Story = {
  ...open(() =>
    over(
      dialog("إصلاح ‎#R-1042", html`${details}${actions("جاهز")}`, {
        placement: "side",
        closeLabel: "إغلاق",
      }),
    ),
  ),
  name: "Side, right to left",
  globals: { direction: "rtl" },
};

export const Long = open(() =>
  over(
    dialog(
      "Everything the studio and its guests agree on when they book a room for a day or for a whole season",
      html`${paragraphs(20)}
        <swell-checkbox label="I agree"></swell-checkbox>
        ${actions("Accept")}`,
    ),
  ),
);

export const Dashboard = open(() => over(booking()), {
  swellConfig: BRANDS.dashboard,
});

export const DashboardSideDark: Story = {
  ...open(
    () =>
      over(
        dialog("Repair #R-1042", html`${details}${actions("Mark ready")}`, {
          placement: "side",
        }),
      ),
    { swellConfig: BRANDS.dashboard, swellTheme: "dark" },
  ),
  name: "Dashboard, side, dark",
};

/** A dialog over a dialog and a message over both. */
export const Stacked: Story = {
  ...open(
    () => html`
      ${over(html`
        <swell-dialog heading="Repair #R-1042" placement="side">
          ${details} ${actions("Mark ready")}
        </swell-dialog>
      `)}
      ${question}<swell-toast></swell-toast>
    `,
  ),
  play: ({ canvasElement }) => {
    for (const each of canvasElement.querySelectorAll("swell-dialog"))
      each.show();
    canvasElement
      .querySelector<SwellToast>("swell-toast")
      ?.show("The booking couldn't be deleted.", { type: "danger" });
  },
};
