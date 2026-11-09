import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import { example, grid, section, sections } from "../../../stories/sections.ts";
import "../text/text.ts";
import "./skeleton.ts";

interface Args {
  appearance: "" | "card";
  width: string;
  size: "xsmall" | "small" | "medium" | "large" | "xlarge";
}

const meta: Meta<Args> = {
  title: "Core/Skeleton",
  component: "swell-skeleton",
};

export default meta;

type Story = StoryObj<Args>;

const SIZES = ["xsmall", "small", "medium", "large", "xlarge"];

const name = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

const column = "display: grid; gap: 8px; width: 320px";

export const Playground: Story = {
  args: { appearance: "", width: "60%", size: "medium" },
  argTypes: {
    size: {
      control: { type: "inline-radio", labels: { medium: "medium (default)" } },
      options: SIZES,
    },
    appearance: {
      control: { type: "inline-radio", labels: { "": "bar (default)" } },
      options: ["", "card"],
    },
  },
  render: ({ appearance, width, size }) =>
    html`<div style=${column}>
      ${
        appearance
          ? html`<swell-skeleton appearance="card" size=${size}
              ><swell-skeleton
                size=${size}
                style=${`width: ${width}`}
              ></swell-skeleton
              ><swell-skeleton size=${size} style="width: 14%"></swell-skeleton
            ></swell-skeleton>`
          : html`<swell-skeleton
              size=${size}
              style=${`width: ${width}`}
            ></swell-skeleton>`
      }
    </div>`,
};

/** An empty delivery option: the name and the price. */
const option = (name: string, price: string) =>
  html`<swell-skeleton appearance="card"
    ><swell-skeleton style=${`width: ${name}`}></swell-skeleton
    ><swell-skeleton style=${`width: ${price}`}></swell-skeleton
  ></swell-skeleton>`;

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "Bars",
        grid(
          example(
            "Lines of text",
            html`<div style=${column}>
              <swell-skeleton></swell-skeleton>
              <swell-skeleton style="width: 80%"></swell-skeleton>
              <swell-skeleton style="width: 45%"></swell-skeleton>
            </div>`,
          ),
          example(
            "A price in a row",
            html`<div
              style="display: flex; justify-content: space-between; align-items: center; width: 320px"
            >
              <swell-text>Shipping</swell-text>
              <swell-skeleton style="width: 56px"></swell-skeleton>
            </div>`,
          ),
        ),
        "A bar fills its container; the host sets its width.",
      ),
      section(
        "Sizes",
        grid(
          ...SIZES.map((size) =>
            example(
              size === "medium" ? "Medium (default)" : name(size),
              html`<div style=${column}>
                <swell-skeleton
                  size=${size}
                  style="width: 60%"
                ></swell-skeleton>
                <swell-skeleton appearance="card" size=${size}
                  ><swell-skeleton
                    size=${size}
                    style="width: 38%"
                  ></swell-skeleton
                  ><swell-skeleton
                    size=${size}
                    style="width: 14%"
                  ></swell-skeleton
                ></swell-skeleton>
              </div>`,
            ),
          ),
        ),
        "A bar is 4px lower than the text of its size, a card as high as a control of its size; the host gives the bars of a card the card's size.",
      ),
      section(
        "Cards",
        grid(
          example(
            "Delivery options loading",
            html`<div style=${column} aria-busy="true">
              ${option("38%", "14%")}${option("31%", "12%")}${option("42%", "13%")}
            </div>`,
          ),
        ),
        "A card is the empty frame of an option card. The host marks the region busy; skeletons are hidden from screen readers.",
      ),
    ),
};
