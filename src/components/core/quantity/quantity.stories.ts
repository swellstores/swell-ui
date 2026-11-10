import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, type TemplateResult } from "lit";
import {
  example,
  grid,
  section,
  sections,
  SIZE_CONTROL,
  sizeCaption,
  SIZES,
} from "../../../stories/sections.ts";
import "../text/text.ts";
import type { SwellQuantity } from "./quantity.ts";
import "./quantity.ts";

interface Args {
  value: number;
  min: number;
  max: number;
  step: number;
  size: "xsmall" | "small" | "medium" | "large" | "xlarge";
  disabled: boolean;
  busy: boolean;
}

const meta: Meta<Args> = {
  title: "Core/Quantity",
  component: "swell-quantity",
};

export default meta;

type Story = StoryObj<Args>;

export const Playground: Story = {
  args: {
    value: 2,
    min: 1,
    max: 9,
    step: 1,
    size: "medium",
    disabled: false,
    busy: false,
  },
  argTypes: {
    size: SIZE_CONTROL,
  },
  render: ({ value, min, max, step, size, disabled, busy }) => html`
    <swell-quantity
      aria-label="Quantity, House Blend"
      value=${value}
      min=${min}
      max=${max}
      step=${step}
      size=${size}
      ?disabled=${disabled}
      ?busy=${busy}
    ></swell-quantity>
  `,
};

/** A cart line: the quantity is named by the item's name, which sits in the page. */
const line = (
  id: string,
  name: string,
  variant: string,
  price: string,
  quantity: TemplateResult,
) => html`
  <div
    data-line
    style="display: flex; gap: 12px; align-items: flex-start; max-width: 360px"
  >
    <div
      style="flex: none; width: 56px; height: 56px; border-radius: 12px; background: light-dark(#f2e9df, #3a2f24)"
    ></div>
    <div
      style="flex: 1; display: flex; flex-direction: column; align-items: flex-start; gap: 2px"
    >
      <swell-text type="strong" id=${id}>${name}</swell-text>
      <swell-text type="caption" variant="secondary">${variant}</swell-text>
      <div style="margin-top: 6px">${quantity}</div>
    </div>
    <swell-text type="strong" style="font-variant-numeric: tabular-nums"
      >${price}</swell-text
    >
  </div>
`;

/** Removes the line when its quantity reaches 0, as a host does with an added offer. */
function leaveAtZero(event: Event) {
  const quantity = event.target as SwellQuantity;
  if (quantity.value === 0) quantity.closest("[data-line]")?.remove();
}

/** Each theme renders the story again, so the names' ids carry the render's number. */
let renders = 0;

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () => {
    const n = ++renders;
    return sections(
      section(
        "Counts",
        grid(
          example(
            "Default",
            html`<swell-quantity
              aria-label="Quantity"
              value="2"
              max="9"
            ></swell-quantity>`,
          ),
          example(
            "At the minimum",
            html`<swell-quantity
              aria-label="Quantity"
              value="1"
              max="9"
            ></swell-quantity>`,
          ),
          example(
            "At the maximum",
            html`<swell-quantity
              aria-label="Quantity"
              value="9"
              max="9"
            ></swell-quantity>`,
          ),
          example(
            "Down to 0",
            html`<swell-quantity
              aria-label="Quantity"
              min="0"
              value="0"
              max="9"
            ></swell-quantity>`,
          ),
          example(
            "Disabled",
            html`<swell-quantity
              aria-label="Quantity"
              value="2"
              disabled
            ></swell-quantity>`,
          ),
          example(
            "Busy",
            html`<swell-quantity
              aria-label="Quantity"
              value="2"
              max="9"
              busy
            ></swell-quantity>`,
          ),
        ),
        "The up and down arrows change the count, Home and End set the limits; − and + are for the pointer and fade at a limit. A busy quantity, such as one whose cart updates, keeps the focus and ignores steps.",
      ),
      section(
        "Sizes",
        grid(
          ...SIZES.map((size) =>
            example(
              sizeCaption(size),
              html`<swell-quantity
                aria-label="Quantity"
                size=${size}
                value="2"
                max="9"
              ></swell-quantity>`,
            ),
          ),
        ),
        "A quantity shares its height and text with a button or a field of its size.",
      ),
      section(
        "In a cart line",
        html`<div style="display: grid; gap: 16px">
          ${line(
            `item-blend-${n}`,
            "House Blend",
            "Whole bean · 340 g",
            "$36.00",
            html`<swell-quantity
              aria-labelledby="item-blend-${n}"
              size="xsmall"
              value="2"
              max="9"
            ></swell-quantity>`,
          )}
          <div @change=${leaveAtZero}>
            ${line(
              `item-filters-${n}`,
              "Paper filters",
              "Added with 25% off",
              "$6.00",
              html`<swell-quantity
                aria-labelledby="item-filters-${n}"
                size="xsmall"
                min="0"
                value="1"
                max="9"
              ></swell-quantity>`,
            )}
          </div>
        </div>`,
        "A cart line takes size xsmall. Each quantity is named by its item's name through aria-labelledby. The added offer has min 0: at 0 this story removes its line, as a host does.",
      ),
    );
  },
};
