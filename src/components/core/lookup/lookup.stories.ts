import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing } from "lit";
import { configure } from "../../../runtime/config.ts";
import { frameSettings } from "../../../stories/frame.ts";
import { pin, search } from "../../../stories/icons.ts";
import { example, grid, section, sections } from "../../../stories/sections.ts";
import "./lookup.ts";

/** Addresses as a place search returns them: the street, and the place under it. */
const ADDRESSES = [
  ["1600 Amphitheatre Pkwy", "Mountain View, CA 94043"],
  ["1 Apple Park Way", "Cupertino, CA 95014"],
  ["410 Terry Ave N", "Seattle, WA 98109"],
] as const;

const options = (
  addresses: readonly (readonly [string, string])[] = ADDRESSES,
) =>
  html`<swell-lookup-list>
    ${addresses.map(
      ([street, place]) =>
        html`<swell-lookup-option value=${street} hint=${place}
          >${pin("start")}${street}</swell-lookup-option
        >`,
    )}
  </swell-lookup-list>`;

/** The action a checkout puts at the end of the list. */
const manual = html`<button slot="action" type="button">
  Enter the address manually
</button>`;

interface Args {
  label: string;
  placeholder: string;
  hint: string;
  error: string;
  invalid: boolean;
  disabled: boolean;
  appearance: "" | "outline" | "filled" | "underline";
  size: "small" | "medium" | "large";
  labelPosition: "above" | "floating";
  start: "none" | "search";
}

const meta: Meta<Args> = {
  title: "Core/Lookup",
  component: "swell-lookup",
};

export default meta;

type Story = StoryObj<Args>;

export const Playground: Story = {
  args: {
    label: "Address",
    placeholder: "Start typing your address",
    hint: "",
    error: "Enter your address.",
    invalid: false,
    disabled: false,
    appearance: "",
    size: "medium",
    labelPosition: "floating",
    start: "search",
  },
  argTypes: {
    appearance: {
      control: { type: "inline-radio", labels: { "": "default" } },
      options: ["", "outline", "filled", "underline"],
    },
    size: { control: "inline-radio", options: ["small", "medium", "large"] },
    labelPosition: {
      name: "label position",
      description:
        "The `control.field.label.position` setting; it applies to every field on the page.",
      control: "inline-radio",
      options: ["above", "floating"],
    },
    start: {
      description: "Content the host puts into the `start` slot.",
      control: "inline-radio",
      options: ["none", "search"],
    },
  },
  parameters: { docs: { story: { inline: false, iframeHeight: 420 } } },
  decorators: [
    (story, { args, globals }) => {
      configure(
        frameSettings(globals, {
          swellConfig: {
            control: { field: { label: { position: args.labelPosition } } },
          },
        }).config,
      );
      return story();
    },
  ],
  render: ({
    label,
    placeholder,
    hint,
    error,
    invalid,
    disabled,
    appearance,
    size,
    start,
  }) => html`
    <swell-lookup
      label=${label}
      placeholder=${placeholder || nothing}
      hint=${hint || nothing}
      error=${error || nothing}
      appearance=${appearance || nothing}
      size=${size}
      autocomplete="off"
      ?invalid=${invalid}
      ?disabled=${disabled}
      >${start === "search" ? search("start") : nothing}${options()}${manual}</swell-lookup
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
        "Field",
        html`${APPEARANCES.map((appearance) =>
          grid(
            example(
              `${name(appearance)} · empty`,
              html`<swell-lookup
                appearance=${appearance}
                label="Address"
                placeholder="Start typing your address"
                autocomplete="off"
                >${search("start")}${options()}</swell-lookup
              >`,
            ),
            example(
              `${name(appearance)} · with a value`,
              html`<swell-lookup
                appearance=${appearance}
                label="Address"
                value="1600 Amphitheatre Pkwy"
                autocomplete="off"
                >${search("start")}${options()}</swell-lookup
              >`,
            ),
            example(
              `${name(appearance)} · invalid with an error`,
              html`<swell-lookup
                appearance=${appearance}
                label="Address"
                error="Enter your address."
                invalid
                autocomplete="off"
                >${search("start")}${options()}</swell-lookup
              >`,
            ),
            example(
              `${name(appearance)} · disabled`,
              html`<swell-lookup
                appearance=${appearance}
                label="Address"
                disabled
                autocomplete="off"
                >${search("start")}${options()}</swell-lookup
              >`,
            ),
          ),
        )}`,
        "The field is a swell-input: every appearance, size and state it has, the lookup has too. The open list is in the Open, Pointed and Nothing Found stories: only the focused field shows its list.",
      ),
    ),
};

const openList = (listed = options()) => html`
  <div style="max-width: 360px; min-height: 340px">
    <swell-lookup label="Address" autocomplete="off"
      >${search("start")}${listed}${manual}</swell-lookup
    >
  </div>
`;

/**
 * Types into the lookup of one theme, and presses `keys` after it: the decorator shows both themes,
 * and the focus can be in one field only.
 */
const typeIn =
  (theme: number, text = "1", keys: string[] = []) =>
  ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const lookups = canvasElement.querySelectorAll("swell-lookup");
    const input =
      lookups[Math.min(theme, lookups.length - 1)]?.querySelector("input");
    if (!input) return;
    input.focus();
    input.value = text;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    for (const key of keys)
      input.dispatchEvent(
        new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
      );
  };

export const Open: Story = {
  parameters: { controls: { disable: true } },
  render: () => openList(),
  play: typeIn(0),
};

export const OpenDark: Story = {
  parameters: { controls: { disable: true } },
  render: () => openList(),
  play: typeIn(1),
};

/** The keyboard points at the second suggestion: it shows the focus look, while the focus stays in the input. */
export const Pointed: Story = {
  parameters: { controls: { disable: true } },
  render: () => openList(),
  play: typeIn(0, "1", ["ArrowDown", "ArrowDown"]),
};

/** The host found nothing: a disabled suggestion says so, and the action stays. */
export const NothingFound: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    openList(
      html`<swell-lookup-list
        ><swell-lookup-option disabled
          >No addresses match</swell-lookup-option
        ></swell-lookup-list
      >`,
    ),
  play: typeIn(0, "zzz"),
};
