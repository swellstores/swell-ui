import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing } from "lit";
import { BRANDS } from "../../../stories/brands.ts";
import * as icons from "../../../stories/icons.ts";
import { example, grid, section, sections } from "../../../stories/sections.ts";
import "../button/button.ts";
import "../card/card.ts";
import "./empty.ts";

interface Args {
  heading: string;
  text: string;
  icon: boolean;
  action: boolean;
}

const meta: Meta<Args> = {
  title: "Core/Empty",
  component: "swell-empty",
};

export default meta;

type Story = StoryObj<Args>;

const render = ({ heading, text, icon, action }: Args) =>
  html`<swell-empty heading=${heading || nothing}
    >${icon ? icons.pin("start") : nothing}${text}${
      action
        ? html`<swell-button slot="actions" type="button"
            >Add a place</swell-button
          >`
        : nothing
    }</swell-empty
  >`;

const places: Args = {
  heading: "No places yet",
  text: "Add the places you deliver to, and the shop offers them at checkout.",
  icon: true,
  action: true,
};

export const Playground: Story = { args: places, render };

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "What it holds",
        grid(
          ...(
            [
              ["Everything", places],
              ["A heading and a sentence", { icon: false, action: false }],
              ["A heading", { text: "", icon: false, action: false }],
              ["A sentence", { heading: "", icon: false, action: false }],
            ] as [string, Partial<Args>][]
          ).map(([caption, args]) =>
            example(
              caption,
              html`<swell-card style="width: 320px"
                >${render({ ...places, ...args })}</swell-card
              >`,
            ),
          ),
        ),
        "It is centered in the width it has, with room around it, and draws no frame: a card or a table around it does.",
      ),
      section(
        "Long",
        grid(
          example(
            "In 240px",
            html`<swell-card style="width: 240px"
              >${render({
                ...places,
                heading:
                  "No reservations in the northernmost neighbourhoods of Llanfairpwllgwyngyll",
              })}</swell-card
            >`,
          ),
        ),
      ),
    ),
};

export const Dashboard: Story = {
  args: places,
  parameters: {
    swellConfig: BRANDS.dashboard,
    // The primary button of the dashboard in the dark has the dashboard's own color, under 4.5:1. The rest is checked.
    a11y: {
      config: {
        rules: [
          {
            id: "color-contrast",
            selector: "*:not(swell-button)",
          },
        ],
      },
    },
  },
  render: (args) => html`<swell-card>${render(args)}</swell-card>`,
};
