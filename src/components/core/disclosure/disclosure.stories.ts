import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import { plus } from "../../../stories/icons.ts";
import {
  example,
  section,
  sections,
  stack,
} from "../../../stories/sections.ts";
import "../button/button.ts";
import "../checkbox/checkbox.ts";
import "../input/input.ts";
import "../link/link.ts";
import "../textarea/textarea.ts";
import type { SwellDisclosure } from "./disclosure.ts";
import "./disclosure.ts";

interface Args {
  trigger: string;
  open: boolean;
}

const meta: Meta<Args> = {
  title: "Core/Disclosure",
  component: "swell-disclosure",
};

export default meta;

type Story = StoryObj<Args>;

/** The prototype's trigger: a plain link with a plus icon. */
const trigger = (label: string) =>
  html`<swell-link slot="trigger" appearance="plain"
    >${plus("start")}${label}</swell-link
  >`;

const apartment = html`<swell-input
  label="Apartment, suite, etc."
  optional="(optional)"
  autocomplete="address-line2"
></swell-input>`;

export const Playground: Story = {
  args: { trigger: "Add apartment, suite, etc.", open: false },
  render: ({ trigger: label, open }) => html`
    <swell-disclosure ?open=${open}
      >${trigger(label)}${apartment}</swell-disclosure
    >
  `,
};

/** Opens the save box while its checkbox is checked, as the host does. */
function toggleSave(event: Event) {
  const checked = (event.target as HTMLInputElement).checked;
  const box = (event.currentTarget as HTMLElement).nextElementSibling;
  (box as SwellDisclosure).open = checked;
}

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "Reveals",
        stack(
          example(
            "Apartment",
            html`<swell-disclosure
              >${trigger("Add apartment, suite, etc.")}${apartment}</swell-disclosure
            >`,
          ),
          example(
            "Discount code",
            html`<swell-disclosure
              >${trigger("Add discount code")}
              <div style="display: flex; gap: 8px; align-items: start">
                <swell-input
                  label="Discount code"
                  style="flex: 1"
                ></swell-input>
                <swell-button variant="secondary" type="button"
                  >Apply</swell-button
                >
              </div></swell-disclosure
            >`,
          ),
          example(
            "Note",
            html`<swell-disclosure
              >${trigger("Add a note")}<swell-textarea
                label="Note"
                optional="(optional)"
              ></swell-textarea
            ></swell-disclosure>`,
          ),
        ),
        "The trigger opens the content and leaves; the focus moves to the first field.",
      ),
      section(
        "Opened by the host",
        stack(
          example(
            "From a checkbox",
            html`<div>
              <swell-checkbox
                label="Save my information for a faster checkout"
                @change=${toggleSave}
              ></swell-checkbox>
              <swell-disclosure>
                <swell-input
                  label="Password"
                  type="password"
                  style="margin-top: 12px"
                ></swell-input>
              </swell-disclosure>
            </div>`,
          ),
          example(
            "Open on load",
            html`<swell-disclosure open
              >${trigger("Add apartment, suite, etc.")}<swell-input
                label="Apartment, suite, etc."
                optional="(optional)"
                value="Apt 4B"
              ></swell-input
            ></swell-disclosure>`,
          ),
        ),
        "The host sets open itself: from a checkbox, or on load when the field already has a value. The focus stays where it is.",
      ),
    ),
};
