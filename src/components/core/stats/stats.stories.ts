import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing, type TemplateResult } from "lit";
import { BRANDS } from "../../../stories/brands.ts";
import {
  example,
  grid,
  section,
  sections,
  stack,
} from "../../../stories/sections.ts";
import "../badge/badge.ts";
import "../card/card.ts";
import "./stat.ts";
import "./stats.ts";

interface Args {
  label: string;
  value: string;
  change: number | undefined;
  good: "up" | "down" | "none";
  note: string;
}

const meta: Meta<Args> = {
  title: "Core/Stats",
  component: "swell-stats",
  subcomponents: { "swell-stat": "swell-stat" },
};

export default meta;

type Story = StoryObj<Args>;

const stat = (args: Partial<Args>, content?: TemplateResult) =>
  html`<swell-stat
    label=${args.label ?? nothing}
    value=${args.value ?? nothing}
    change=${args.change ?? nothing}
    good=${args.good ?? nothing}
    note=${args.note ?? nothing}
    >${content ?? nothing}</swell-stat
  >`;

const sales: Args = {
  label: "Sales",
  value: "$48,210",
  change: 0.12,
  good: "up",
  note: "$43,040 last month",
};

const day = [
  sales,
  { label: "Orders", value: "1,284", change: 0.034, note: "1,242 last month" },
  { label: "Late", value: "3", change: -0.4, good: "down" as const },
  { label: "Average order", value: "$37.55", change: 0 },
];

const strip = [
  { label: "In repair", value: "24" },
  { label: "Waiting for parts", value: "7" },
  { label: "Unpaid", value: "$1,480.00" },
];

export const Playground: Story = {
  args: sales,
  argTypes: {
    change: { control: { type: "number", step: 0.01 } },
    good: {
      control: { type: "inline-radio", labels: { up: "up (default)" } },
      options: ["up", "down", "none"],
    },
  },
  render: (args) =>
    html`<swell-stats
      >${stat(args)}${day.slice(1).map((each) => stat(each))}</swell-stats
    >`,
};

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "A change",
        html`<swell-stats
          >${stat({ ...sales, note: "good news" })}${stat({
            label: "Sales",
            value: "$39,120",
            change: -0.08,
            note: "bad news",
          })}${stat({
            label: "Late orders",
            value: "3",
            change: -0.4,
            good: "down",
            note: "good news",
          })}${stat({
            label: "Late orders",
            value: "9",
            change: 2,
            good: "down",
            note: "bad news",
          })}${stat({
            label: "Visits by phone",
            value: "61%",
            change: 0.004,
            good: "none",
            note: "neither",
          })}${stat({
            label: "Average order",
            value: "$37.55",
            change: 0,
            note: "no change",
          })}</swell-stats
        >`,
        "By default up is good news; the attribute good turns that round or leaves the change gray. A change under 10% shows a tenth.",
      ),
      section(
        "Plain, over a list",
        html`<swell-stats appearance="plain"
          >${strip.map((each) => stat(each))}</swell-stats
        >`,
      ),
      section(
        "Other content",
        grid(
          example(
            "A number with a badge",
            html`<swell-stats style="width: min(420px, 100vw - 48px)"
              >${stat(
                { label: "Trial", note: "Ends on January 4" },
                html`9 days <swell-badge>Pro</swell-badge>`,
              )}${stat({ label: "Seats", value: "3 of 5" })}</swell-stats
            >`,
          ),
          example(
            "Alone, in a card",
            html`<swell-card style="width: 220px">${stat(sales)}</swell-card>`,
          ),
        ),
      ),
      section(
        "Widths",
        sections(
          ...[1, 2, 3, 5, 6].map((count) =>
            example(
              String(count),
              html`<swell-stats
                >${[...day, ...day]
                  .slice(0, count)
                  .map((each) => stat(each))}</swell-stats
              >`,
            ),
          ),
        ),
        "The rows stay even, so no number stands alone under the others where it can be helped. Under two columns, an odd last one takes the whole row.",
      ),
    ),
};

export const Long: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    html`<swell-stats
      >${stat({
        label:
          "Average time from a repair's arrival to the message that it is ready",
        value: "3 days 4 hours",
        change: 12.4,
        note: "7 hours in the same thirty days of the year before",
      })}${stat({
        label: "Sales in all currencies",
        value: "-Rp 1,204,883,210,000.00",
        change: -0.0001,
      })}${stat({ label: "Nothing" })}${stat({
        value: "Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch",
      })}</swell-stats
    >`,
};

export const Narrow: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    stack(
      ...[340, 240].map((width) =>
        example(
          `${width}px`,
          html`<swell-stats style="width: ${width}px"
              >${day.slice(1).map((each) => stat(each))}</swell-stats
            ><swell-stats
              appearance="plain"
              style="width: ${width}px; margin-top: 24px"
              >${strip.map((each) => stat(each))}</swell-stats
            >`,
        ),
      ),
    ),
};

export const RightToLeft: Story = {
  globals: { direction: "rtl" },
  parameters: { controls: { disable: true } },
  render: () =>
    html`<swell-stats lang="ar"
      >${stat({ label: "المبيعات", value: "٤٨٬٢١٠ د.إ", change: 0.12, note: "٤٣٬٠٤٠ د.إ الشهر الماضي" })}${stat({ label: "الطلبات", value: "١٬٢٨٤", change: -0.034 })}${stat({ label: "متأخرة", value: "٣", change: -0.4, good: "down" })}</swell-stats
    >`,
};

export const Dashboard: Story = {
  parameters: { controls: { disable: true }, swellConfig: BRANDS.dashboard },
  render: () =>
    stack(
      html`<swell-stats>${day.map((each) => stat(each))}</swell-stats>`,
      html`<swell-stats appearance="plain"
        >${strip.map((each) => stat(each))}</swell-stats
      >`,
    ),
};
