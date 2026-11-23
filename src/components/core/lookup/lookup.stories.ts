import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing, render } from "lit";
import { configure } from "../../../runtime/config.ts";
import { frameSettings } from "../../../stories/frame.ts";
import { pin, search } from "../../../stories/icons.ts";
import {
  example,
  grid,
  section,
  sections,
  SIZE_CONTROL,
  sizeCaption,
  SIZES,
} from "../../../stories/sections.ts";
import "../input/input.ts";
import type { SwellInput } from "../input/input.ts";
import type { SwellLookup } from "./lookup.ts";
import "./lookup.ts";

/** Addresses as a place search returns them: the street, and the place under it. */
const ADDRESSES = [
  ["1600 Amphitheatre Pkwy", "Mountain View, CA 94043"],
  ["1 Apple Park Way", "Cupertino, CA 95014"],
  ["410 Terry Ave N", "Seattle, WA 98109"],
  ["1355 Market St", "San Francisco, CA 94103"],
  ["1 Microsoft Way", "Redmond, WA 98052"],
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
  size: "xsmall" | "small" | "medium" | "large" | "xlarge";
  labelPosition: "above" | "floating";
  listAppearance: "rows" | "menu";
  start: "none" | "search";
}

const APPEARANCES = ["outline", "filled", "underline"] as const;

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
    listAppearance: "rows",
    start: "search",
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
    listAppearance: {
      name: "list appearance",
      description:
        "The `select.list.appearance` setting; it applies to the lists of every select and lookup on the page.",
      control: { type: "inline-radio", labels: { rows: "rows (default)" } },
      options: ["rows", "menu"],
    },
    start: {
      table: { category: "slots" },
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
            field: { label: { position: args.labelPosition } },
            components: {
              select: { list: { appearance: args.listAppearance } },
            },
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
        "The field is a swell-input: every appearance, size and state it has, the lookup has too. The open list is in the Open, Pointed and Nothing found stories: only the focused field shows its list.",
      ),
      section(
        "Sizes",
        grid(
          ...SIZES.map((size) =>
            example(
              sizeCaption(size),
              html`<swell-lookup
                size=${size}
                label="Address"
                value="1600 Amphitheatre Pkwy"
                autocomplete="off"
                >${search("start")}${options()}</swell-lookup
              >`,
            ),
          ),
        ),
        "The list's options take the text of the field's size.",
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

/** Ends the list's entrance, so the checks of a story see its final colors. */
const settle = (lookup: Element | undefined) => {
  const popup = lookup?.shadowRoot?.querySelector('[part="list"]');
  for (const animation of popup?.getAnimations() ?? []) animation.finish();
};

/** Types into the lookup of the theme with index `theme`, or of the last one when the story draws fewer, and presses `keys` after it. */
const typeIn =
  (theme: number, text = "1", keys: string[] = []) =>
  ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const lookups = canvasElement.querySelectorAll("swell-lookup");
    const lookup = lookups[Math.min(theme, lookups.length - 1)];
    const input = lookup?.querySelector("input");
    if (!input) return;
    input.focus();
    input.value = text;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    for (const key of keys)
      input.dispatchEvent(
        new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
      );
    settle(lookup);
  };

export const Open: Story = {
  parameters: { controls: { disable: true }, swellTheme: "light" },
  render: () => openList(),
  play: typeIn(0),
};

export const OpenDark: Story = {
  name: "Open dark",
  parameters: { controls: { disable: true }, swellTheme: "dark" },
  render: () => openList(),
  play: typeIn(1),
};

export const OpenMenu: Story = {
  name: "Open as a menu",
  parameters: {
    controls: { disable: true },
    docs: { story: { inline: false, iframeHeight: 420 } },
    swellTheme: "light",
    swellConfig: { components: { select: { list: { appearance: "menu" } } } },
  },
  render: () => openList(),
  play: typeIn(0),
};

/** The keyboard points at the second suggestion: it shows the focus look, while the focus stays in the input. */
export const Pointed: Story = {
  parameters: { controls: { disable: true }, swellTheme: "light" },
  render: () => openList(),
  play: typeIn(0, "1", ["ArrowDown", "ArrowDown"]),
};

/** The host found nothing: a disabled suggestion says so, and the action stays. */
export const NothingFound: Story = {
  name: "Nothing found",
  parameters: { controls: { disable: true }, swellTheme: "light" },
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

/** The places a fake place search knows. */
const PLACES = [
  {
    street: "1600 Amphitheatre Pkwy",
    city: "Mountain View",
    state: "CA",
    zip: "94043",
  },
  { street: "1 Apple Park Way", city: "Cupertino", state: "CA", zip: "95014" },
  { street: "410 Terry Ave N", city: "Seattle", state: "WA", zip: "98109" },
  {
    street: "1355 Market St",
    city: "San Francisco",
    state: "CA",
    zip: "94103",
  },
  { street: "1601 Willow Rd", city: "Menlo Park", state: "CA", zip: "94025" },
  { street: "1 Microsoft Way", city: "Redmond", state: "WA", zip: "98052" },
  { street: "11 Times Sq", city: "New York", state: "NY", zip: "10036" },
];

/**
 * A checkout's address field. The host looks up places from 3 characters, a moment after the last key,
 * shows them with the place under the street, and fills the rest of the address from the chosen one.
 */
const addressForm = () => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const field = (form: Element, name: string) =>
    form.querySelector(`[name="${name}"]`) as SwellInput;

  const onInput = (event: InputEvent) => {
    // The field fires this input when it writes a chosen suggestion: that isn't a new search.
    if (event.inputType === "insertReplacementText") return;
    const lookup = event.currentTarget as SwellLookup;
    const list = lookup.querySelector("swell-lookup-list") as HTMLElement;
    const query = lookup.value.trim().toLowerCase();
    clearTimeout(timer);
    if (query.length < 3) {
      render(nothing, list);
      return;
    }
    timer = setTimeout(() => {
      const found = PLACES.filter((place) =>
        `${place.street} ${place.city}`.toLowerCase().includes(query),
      );
      render(
        found.length
          ? found.map(
              (place) =>
                html`<swell-lookup-option
                  value=${PLACES.indexOf(place)}
                  hint=${`${place.city}, ${place.state} ${place.zip}`}
                  >${pin("start")}${place.street}</swell-lookup-option
                >`,
            )
          : html`<swell-lookup-option disabled
              >No addresses match</swell-lookup-option
            >`,
        list,
      );
    }, 150);
  };

  const onClick = (event: MouseEvent) => {
    const option = (event.target as Element).closest("swell-lookup-option");
    // A click on "No addresses match" reaches this handler too; the field ignores it, and so does the host.
    if (!option || option.disabled) return;
    const place = PLACES[Number(option.getAttribute("value"))];
    if (!place) return;
    const form = (event.currentTarget as Element).closest("form") as Element;
    field(form, "city").value = place.city;
    field(form, "state").value = place.state;
    field(form, "zip").value = place.zip;
  };

  const onManual = (event: MouseEvent) =>
    field(
      (event.currentTarget as Element).closest("form") as Element,
      "city",
    ).focus();

  return html`
    <form
      style="display: grid; align-content: start; gap: 16px; max-width: 420px; min-height: 480px"
    >
      <swell-lookup
        label="Address"
        name="street"
        autocomplete="off"
        @input=${onInput}
        @click=${onClick}
        >${search("start")}<swell-lookup-list></swell-lookup-list
        ><button slot="action" type="button" @click=${onManual}>
          Enter the address manually
        </button></swell-lookup
      >
      <swell-input
        label="City"
        name="city"
        autocomplete="address-level2"
      ></swell-input>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px">
        <swell-input
          label="State"
          name="state"
          autocomplete="address-level1"
        ></swell-input>
        <swell-input
          label="ZIP code"
          name="zip"
          inputmode="numeric"
          autocomplete="postal-code"
        ></swell-input>
      </div>
    </form>
  `;
};

/** The address field of a checkout, with a fake place search: type "1 " or "san" and choose a place. */
export const Address: Story = {
  parameters: {
    swellTheme: "light",
    controls: { disable: true },
    docs: { story: { inline: false, iframeHeight: 520 } },
  },
  render: addressForm,
  play: async ({ canvasElement }) => {
    const input = canvasElement.querySelector("swell-lookup input");
    if (!(input instanceof HTMLInputElement)) return;
    input.focus();
    input.value = "160";
    input.dispatchEvent(
      new InputEvent("input", { bubbles: true, inputType: "insertText" }),
    );
    // The fake search answers after 150ms; the list opens with its answer.
    for (let wait = 0; wait < 40; wait++) {
      if (input.getAttribute("aria-expanded") === "true") break;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    settle(input.closest("swell-lookup") ?? undefined);
  },
};
