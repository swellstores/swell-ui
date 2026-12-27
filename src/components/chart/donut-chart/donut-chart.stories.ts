import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import { BRANDS } from "../../../stories/brands.ts";
import {
  CHANNELS,
  DOLLARS,
  HARD,
  PRODUCTS,
} from "../../../stories/chart-samples.ts";
import { section, sections } from "../../../stories/sections.ts";
import "./donut-chart.ts";

interface Args {
  parts: number;
  height: number;
  "total-label": string;
}

const meta: Meta<Args> = {
  title: "Chart/Donut chart",
  component: "swell-donut-chart",
};

export default meta;

type Story = StoryObj<Args>;

const orders = html`<swell-donut-chart
  aria-label="Orders by channel"
  category="channel"
  value="orders"
  total-label="orders"
  .rows=${CHANNELS}
></swell-donut-chart>`;

export const Playground: Story = {
  args: { parts: 4, height: 148, "total-label": "Total" },
  argTypes: {
    parts: { control: { type: "range", min: 0, max: 4 } },
  },
  render: ({ parts, height, "total-label": totalLabel }) => html`
    <swell-donut-chart
      aria-label="Orders by channel"
      category="channel"
      value="orders"
      height=${height}
      total-label=${totalLabel}
      .rows=${CHANNELS.slice(0, parts)}
    ></swell-donut-chart>
  `,
};

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "Parts of a whole",
        orders,
        "The legend says the value and the share of each part. The pointer, a finger and the arrow keys bring out one part.",
      ),
      section(
        "More than six parts",
        html`<swell-donut-chart
          aria-label="Sales by product"
          category="name"
          value="sales"
          .rows=${PRODUCTS}
          .format=${DOLLARS}
        ></swell-donut-chart>`,
        "The five largest stay, and the rest counts together.",
      ),
      section(
        "One part, and nothing to share out",
        html`<div style="display: grid; gap: 24px">
          <swell-donut-chart
            aria-label="Orders by channel"
            category="channel"
            value="orders"
            height="110"
            .rows=${CHANNELS.slice(0, 1)}
          ></swell-donut-chart>
          <swell-donut-chart
            aria-label="Orders by channel"
            category="channel"
            height="110"
            .value=${() => 0}
            .rows=${CHANNELS.slice(0, 2)}
          ></swell-donut-chart>
        </div>`,
      ),
    ),
};

export const LongAndExtreme: Story = {
  name: "Long and extreme",
  parameters: { controls: { disable: true } },
  render: () => html`
    <swell-donut-chart
      aria-label="Amounts"
      category="name"
      value="amount"
      total-label="Everything together"
      .rows=${HARD}
      .format=${{ style: "currency", currency: "USD" }}
    ></swell-donut-chart>
  `,
};

export const Empty: Story = {
  parameters: { controls: { disable: true } },
  render: () => html`
    <swell-donut-chart
      aria-label="Orders by channel"
      category="channel"
      value="orders"
      .rows=${[]}
    ></swell-donut-chart>
  `,
};

export const Narrow: Story = {
  parameters: { controls: { disable: true } },
  render: () => html`
    <div style="display: grid; gap: 32px; max-width: 272px">
      ${orders}
      <swell-donut-chart
        aria-label="Amounts"
        category="name"
        value="amount"
        .rows=${HARD}
        .format=${{ style: "currency", currency: "USD" }}
      ></swell-donut-chart>
    </div>
  `,
};

export const RightToLeft: Story = {
  name: "Right to left",
  globals: { direction: "rtl" },
  parameters: { controls: { disable: true } },
  render: () => html`
    <swell-donut-chart
      lang="ar"
      aria-label="الطلبات حسب القناة"
      total-label="المجموع"
      .category=${(row: { id: string }) =>
        ({ c1: "المتجر الإلكتروني", c2: "نقطة البيع", c3: "السوق" })[row.id] ??
        "الجملة"}
      value="orders"
      .rows=${CHANNELS}
    ></swell-donut-chart>
  `,
};

/** The chart as the Swell dashboard draws it. */
export const Dashboard: Story = {
  parameters: {
    controls: { disable: true },
    // A frame of its own on the docs page, where the configuration would reach the other stories.
    docs: { story: { inline: false, iframeHeight: 420 } },
    swellConfig: BRANDS.dashboard,
  },
  render: () => orders,
};
