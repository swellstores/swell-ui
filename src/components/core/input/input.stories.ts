import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { frameSettings } from "../../../stories/frame.ts";
import { html, nothing } from "lit";
import { configure } from "../../../runtime/config.ts";
import { inArea } from "../../../stories/area.ts";
import { check, search } from "../../../stories/icons.ts";
import {
  example,
  grid,
  section,
  sections,
  SIZE_CONTROL,
  sizeCaption,
  SIZES,
} from "../../../stories/sections.ts";
import "../link/link.ts";
import "./input.ts";

/** The check a host shows while the e-mail is valid, in the prototype's success color. */
const valid = check("end", "color: light-dark(#12945e, #6fd3a3)");

/** A card brand chip, drawn by the host like the prototype's. */
const card = html`<span
  slot="end"
  style="display: grid; place-items: center; height: 22px; padding: 0 7px; border: 1px solid #e4e7ec; border-radius: 5px; background: #fff; color: #1a1f71; font: italic 800 10px / 1 sans-serif; letter-spacing: 0.02em"
  >VISA</span
>`;

const ENDS = { none: nothing, check: valid, card };

interface Args {
  label: string;
  hint: string;
  error: string;
  invalid: boolean;
  disabled: boolean;
  appearance: "" | "outline" | "filled" | "underline";
  size: "xsmall" | "small" | "medium" | "large" | "xlarge";
  labelPosition: "above" | "floating";
  invalidFocus: "danger" | "focus";
  start: "none" | "search";
  end: keyof typeof ENDS;
}

const meta: Meta<Args> = {
  title: "Core/Input",
  component: "swell-input",
};

export default meta;

type Story = StoryObj<Args>;

export const Playground: Story = {
  args: {
    label: "Email",
    hint: "We send the receipt here.",
    error: "Enter an email address.",
    invalid: false,
    disabled: false,
    appearance: "",
    size: "medium",
    labelPosition: "floating",
    invalidFocus: "danger",
    start: "none",
    end: "none",
  },
  argTypes: {
    appearance: {
      control: { type: "inline-radio", labels: { "": "outline (default)" } },
      options: ["", "filled", "underline"],
    },
    size: SIZE_CONTROL,
    labelPosition: {
      name: "label position",
      description:
        "The `field.label.position` setting; it applies to every field on the page.",
      control: {
        type: "inline-radio",
        labels: { floating: "floating (default)" },
      },
      options: ["above", "floating"],
    },
    invalidFocus: {
      name: "invalid focus",
      description:
        "The `field.invalid.focus` setting; it applies to every field on the page. Mark the field invalid and focus it.",
      control: { type: "inline-radio", labels: { danger: "danger (default)" } },
      options: ["danger", "focus"],
    },
    start: {
      table: { category: "slots" },
      description: "Content the host puts into the `start` slot.",
      control: "inline-radio",
      options: ["none", "search"],
    },
    end: {
      table: { category: "slots" },
      description: "Content the host puts into the `end` slot.",
      control: "inline-radio",
      options: Object.keys(ENDS),
    },
  },
  parameters: { docs: { story: { inline: false, iframeHeight: 360 } } },
  decorators: [
    (story, { args, globals }) => {
      configure(
        frameSettings(globals, {
          swellConfig: {
            field: {
              label: { position: args.labelPosition },
              invalid: { focus: args.invalidFocus },
            },
          },
        }).config,
      );
      return story();
    },
  ],
  render: ({
    label,
    hint,
    error,
    invalid,
    disabled,
    appearance,
    size,
    start,
    end,
  }) => html`
    <swell-input
      label=${label}
      hint=${hint || nothing}
      error=${error || nothing}
      appearance=${appearance || nothing}
      size=${size}
      type="email"
      autocomplete="email"
      ?invalid=${invalid}
      ?disabled=${disabled}
      >${start === "search" ? search("start") : nothing}${ENDS[end]}</swell-input
    >
  `,
};

const APPEARANCES = ["outline", "filled", "underline"] as const;

const name = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "Appearances",
        grid(
          ...APPEARANCES.map((appearance) =>
            example(
              name(appearance),
              html`<swell-input
                appearance=${appearance}
                label="City"
                value="Oslo"
              ></swell-input>`,
            ),
          ),
        ),
      ),
      section(
        "Sizes",
        grid(
          ...SIZES.map((size) =>
            example(
              sizeCaption(size),
              html`<swell-input
                size=${size}
                label=${`Size ${size}`}
              ></swell-input>`,
            ),
          ),
        ),
      ),
      section(
        "States",
        html`${APPEARANCES.map((appearance) =>
          grid(
            example(
              `${name(appearance)} · placeholder`,
              html`<swell-input
                appearance=${appearance}
                label="Name"
                placeholder="Ada Lovelace"
              ></swell-input>`,
            ),
            example(
              `${name(appearance)} · with a hint`,
              html`<swell-input
                appearance=${appearance}
                label="City"
                value="Oslo"
                hint="Where we deliver."
              ></swell-input>`,
            ),
            example(
              `${name(appearance)} · invalid with an error`,
              html`<swell-input
                appearance=${appearance}
                label="Email"
                value="ada@"
                error="Enter an email address."
                invalid
              ></swell-input>`,
            ),
            example(
              `${name(appearance)} · disabled`,
              html`<swell-input
                appearance=${appearance}
                label="Company"
                disabled
              ></swell-input>`,
            ),
            example(
              `${name(appearance)} · read-only`,
              html`<swell-input
                appearance=${appearance}
                label="Order number"
                value="SW-10482"
                readonly
              ></swell-input>`,
            ),
          ),
        )}`,
        "Every state in each appearance.",
      ),
      section(
        "A host's disabled field",
        inArea(
          "input-disabled",
          {
            field: {
              disabled: {
                opacity: 1,
                color: {
                  background: { light: "#f2f4f7", dark: "#1c1e21" },
                  foreground: { light: "#5b6170", dark: "#b0b5c0" },
                },
              },
            },
          },
          grid(
            ...APPEARANCES.map((appearance) =>
              example(
                `${name(appearance)} · disabled`,
                html`<swell-input
                  label="SKU"
                  value="TS-01"
                  appearance=${appearance}
                  disabled
                ></swell-input>`,
              ),
            ),
          ),
        ),
        "An area of the page configured on its own: field.disabled.opacity keeps the field whole, field.disabled.color.background fills it over its own background and field.disabled.color.foreground draws its text.",
      ),
      section(
        "Optional marker",
        grid(
          example(
            "Resting",
            html`<swell-input
              label="Phone"
              optional="(optional)"
              type="tel"
            ></swell-input>`,
          ),
          example(
            "Raised",
            html`<swell-input
              label="Apartment, suite, etc."
              optional="(optional)"
              value="Apt 4B"
            ></swell-input>`,
          ),
        ),
        "The host passes the marker in its language; it follows the label in the quiet color and joins the field's name.",
      ),
      section(
        "Dates and times",
        html`${[
          ["date", "2026-12-28"],
          ["time", "14:30"],
          ["datetime-local", "2026-12-28T14:30"],
          ["month", "2026-12"],
        ].map(([type, value]) =>
          grid(
            example(
              `${name(type as string)} · empty`,
              html`<swell-input label="Due" type=${type}></swell-input>`,
            ),
            example(
              `${name(type as string)} · with a value`,
              html`<swell-input
                label="Due"
                type=${type}
                value=${value}
              ></swell-input>`,
            ),
          ),
        )}`,
        "The browser draws the parts, its own mm/dd/yyyy and the picker, and shows a date as the reader writes it. Firefox and Safari on a computer have no month picker: there a month is typed as 2026-12.",
      ),
      section(
        "In a table's cell",
        grid(
          example(
            "Named by aria-label",
            html`<swell-input
              size="xsmall"
              aria-label="Cost of TS-01"
              value="12.40"
              inputmode="decimal"
            ></swell-input>`,
          ),
        ),
        "Without a label the field takes its name from its own aria-label.",
      ),
      section(
        "Hint content",
        grid(
          example(
            "A suggestion",
            html`<swell-input label="Email" value="ada@gmial.com" type="email"
              ><span slot="hint"
                >Did you mean <swell-link>ada@gmail.com</swell-link>?</span
              ></swell-input
            >`,
          ),
        ),
        "Content in the hint slot takes the place of the hint text and describes the field, such as a suggestion the shopper can take with one press.",
      ),
      section(
        "Start and end content",
        grid(
          example(
            "Start icon",
            html`<swell-input label="Address" autocomplete="street-address"
              >${search("start")}</swell-input
            >`,
          ),
          example(
            "End check",
            html`<swell-input label="Email" type="email" value="ada@example.com"
              >${valid}</swell-input
            >`,
          ),
          example(
            "End logo",
            html`<swell-input
              label="Card number"
              value="4242 4242 4242 4242"
              autocomplete="cc-number"
              >${card}</swell-input
            >`,
          ),
          example(
            "Both, underline",
            html`<swell-input appearance="underline" label="Address"
              >${search("start")}${valid}</swell-input
            >`,
          ),
        ),
        "The host passes its own content; an svg is drawn 4px larger than the text, in the quiet color, and other content keeps its size.",
      ),
    ),
};

const column = "display: grid; gap: 16px; max-width: 360px";

const states = (appearance: string) => html`
  <swell-input
    appearance=${appearance}
    label="Name"
    placeholder="Ada Lovelace"
  ></swell-input>
  <swell-input
    appearance=${appearance}
    label="City"
    value="Oslo"
    hint="Where we deliver."
  ></swell-input>
  <swell-input
    appearance=${appearance}
    label="Email"
    value="ada@"
    error="Enter an email address."
    invalid
  ></swell-input>
  <swell-input appearance=${appearance} label="Company" disabled></swell-input>
`;

export const LabelAbove: Story = {
  name: "Label above",
  parameters: {
    controls: { disable: true },
    docs: { story: { inline: false, iframeHeight: 420 } },
    swellConfig: { field: { label: { position: "above" } } },
  },
  render: () => html`
    <div style=${column}>
      ${APPEARANCES.map((appearance) => states(appearance))}
      ${SIZES.map(
        (size) =>
          html`<swell-input
            size=${size}
            label=${`Size ${size}`}
            value="Oslo"
          ></swell-input>`,
      )}
      <swell-input placeholder="Search products"></swell-input>
      <swell-input label="Phone" optional="(optional)" type="tel"></swell-input>
    </div>
  `,
};
