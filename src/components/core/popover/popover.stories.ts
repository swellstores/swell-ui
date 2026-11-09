import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, svg, type TemplateResult } from "lit";
import { section, sections } from "../../../stories/sections.ts";
import "../button/button.ts";
import "../link/link.ts";
import "../radio/radio-option.ts";
import "../radio/radio.ts";
import "../text/text.ts";
import "./popover.ts";

interface Args {
  open: boolean;
  label: string;
}

const meta: Meta<Args> = {
  title: "Core/Popover",
  component: "swell-popover",
};

export default meta;

type Story = StoryObj<Args>;

const icon = (slot: string, body: TemplateResult, className = "") =>
  html`<svg
    slot=${slot}
    class=${className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.75"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    ${body}
  </svg>`;

const GLOBE = icon(
  "start",
  svg`<circle cx="12" cy="12" r="10"></circle><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"></path><path d="M2 12h20"></path>`,
);
const CHEVRON = icon("end", svg`<path d="m6 9 6 6 6-6"></path>`, "chevron");

/** The host turns its chevron while the popover is open; the kit sets `aria-expanded` on the trigger. */
const TURN = html`<style>
  .locale .chevron {
    transition: rotate var(--swell-motion-duration-base)
      var(--swell-motion-easing);
  }
  .locale[aria-expanded="true"] .chevron {
    rotate: 180deg;
  }
</style>`;

const LANGUAGES = [
  ["en", "English"],
  ["de", "Deutsch"],
  ["ru", "Русский"],
];
const CURRENCIES = [
  ["USD", "USD $"],
  ["EUR", "EUR €"],
  ["NZD", "NZD $"],
];

/** Shows the chosen language and currency on the trigger, as a host does. */
function relabel(event: Event) {
  const popover = (event.target as Element).closest("swell-popover");
  const chosen = [...(popover?.querySelectorAll("swell-radio") ?? [])].map(
    (group) =>
      group
        .querySelector(
          `swell-radio-option[value="${(group as HTMLElement & { value: string }).value}"]`,
        )
        ?.textContent?.trim(),
  );
  const label = popover?.querySelector(".locale-label");
  if (label) label.textContent = chosen.join(" · ");
}

const options = (list: string[][]) =>
  list.map(
    ([value, label]) =>
      html`<swell-radio-option value=${value ?? ""}
        >${label}</swell-radio-option
      >`,
  );

const picker = (open = false, label = "Language and currency") => html`
  ${TURN}
  <swell-popover aria-label=${label} ?open=${open} @change=${relabel}>
    <swell-button
      slot="trigger"
      class="locale"
      type="button"
      size="xsmall"
      variant="secondary"
      appearance="outline"
      >${GLOBE}<span class="locale-label">English · USD $</span
      >${CHEVRON}</swell-button
    >
    <div style="display: grid; gap: 10px; width: 286px">
      <swell-text type="eyebrow" variant="secondary">Language</swell-text>
      <swell-radio
        aria-label="Language"
        value="en"
        appearance="button"
        style="margin-bottom: 6px"
        >${options(LANGUAGES)}</swell-radio
      >
      <swell-text type="eyebrow" variant="secondary">Currency</swell-text>
      <swell-radio
        aria-label="Currency"
        value="USD"
        appearance="button"
        style="margin-bottom: 6px"
        >${options(CURRENCIES)}</swell-radio
      >
      <swell-text type="caption" variant="secondary"
        >Prices update right away. Your card is always charged in
        USD.</swell-text
      >
    </div>
  </swell-popover>
`;

export const Playground: Story = {
  args: { open: false, label: "Language and currency" },
  argTypes: {
    label: { name: "aria-label", description: "The name of the dialog." },
  },
  render: ({ open, label }) => html`
    <div style="min-height: 320px">${picker(open, label)}</div>
  `,
};

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "Language and currency",
        html`<div
          style="display: flex; justify-content: flex-end; min-height: 300px"
        >
          ${picker()}
        </div>`,
        "The trigger at the end of a header opens the panel at its end edge. The choices keep it open; Escape, a press outside or the focus leaving close it.",
      ),
      section(
        "A note",
        html`<div style="min-height: 180px">
          <swell-popover aria-label="Why we ask for a phone number">
            <swell-button
              slot="trigger"
              type="button"
              size="xsmall"
              variant="secondary"
              appearance="plain"
              >Why a phone number?</swell-button
            >
            <div style="display: grid; gap: 8px; width: 240px">
              <swell-text
                >The courier calls if they can't find the door.</swell-text
              >
              <swell-link href="#privacy">How we use it</swell-link>
            </div>
          </swell-popover>
        </div>`,
        "The content sets the panel's width.",
      ),
    ),
};

const openPicker = () => html`<div style="min-height: 320px">${picker()}</div>`;

/** Opens the popover of one theme: the decorator shows both, and one open panel closes the other. */
const openIn =
  (theme: number) =>
  ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const popovers = canvasElement.querySelectorAll("swell-popover");
    const popover = popovers[Math.min(theme, popovers.length - 1)];
    if (popover) popover.open = true;
  };

export const Open: Story = {
  // One popup opens at a time, so the story draws the light theme only.
  globals: { theme: "light" },
  parameters: { controls: { disable: true } },
  render: openPicker,
  play: openIn(0),
};

export const OpenDark: Story = {
  name: "Open dark",
  // One popup opens at a time, so the story draws the dark theme only.
  globals: { theme: "dark" },
  parameters: { controls: { disable: true } },
  render: openPicker,
  play: openIn(1),
};
