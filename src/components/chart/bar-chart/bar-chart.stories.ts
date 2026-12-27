import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import { BRANDS } from "../../../stories/brands.ts";
import { days, DOLLARS, HARD, MONTHS } from "../../../stories/chart-samples.ts";
import { example, section, sections } from "../../../stories/sections.ts";
import "./bar-chart.ts";

interface Args {
  points: number;
  severalSeries: boolean;
  stacked: boolean;
  height: number;
}

const meta: Meta<Args> = {
  title: "Chart/Bar chart",
  component: "swell-bar-chart",
};

export default meta;

type Story = StoryObj<Args>;

const CHANNELS = [
  { label: "Online", value: "channel.online" },
  { label: "Stores", value: "channel.stores" },
];

const chart = (stacked: boolean) => html`
  <swell-bar-chart
    aria-label="Sales by channel"
    category="month"
    ?stacked=${stacked}
    .series=${CHANNELS}
    .rows=${MONTHS}
    .format=${DOLLARS}
  ></swell-bar-chart>
`;

const sales = html`<swell-bar-chart
  aria-label="Sales by month"
  category="month"
  value="sales"
  .rows=${MONTHS}
  .format=${DOLLARS}
></swell-bar-chart>`;

export const Playground: Story = {
  args: { points: 12, severalSeries: true, stacked: false, height: 240 },
  argTypes: {
    points: { control: { type: "range", min: 0, max: 12 } },
  },
  render: ({ points, severalSeries, stacked, height }) => html`
    <swell-bar-chart
      aria-label="Sales by month"
      category="month"
      value="sales"
      height=${height}
      ?stacked=${stacked}
      .series=${severalSeries ? CHANNELS : null}
      .rows=${MONTHS.slice(0, points)}
      .format=${DOLLARS}
    ></swell-bar-chart>
  `,
};

/** Six regions and one more, a share of the month's sales each. */
const REGIONS = [
  "North",
  "South",
  "East",
  "West",
  "Center",
  "Islands",
  "Sea",
].map((label, index) => ({
  label,
  value: (row: { sales: number }) => row.sales / (index + 3),
}));

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "One series",
        sales,
        "The pointer, a finger and the arrow keys show the value of one bar, and the others step back.",
      ),
      section(
        "Several series",
        html`<div style="display: grid; gap: 24px">
          ${example("Side by side", chart(false))}
          ${example("On each other, with stacked", chart(true))}
        </div>`,
        "A legend names the series; the tip and the table for screen readers say every value.",
      ),
      section(
        "Under zero",
        html`<swell-bar-chart
          aria-label="Profit by month"
          category="month"
          value="profit"
          .rows=${MONTHS}
          .format=${DOLLARS}
        ></swell-bar-chart>`,
      ),
      section(
        "Many",
        html`<div style="display: grid; gap: 24px">
          ${example(
            "Ninety days",
            html`<swell-bar-chart
              aria-label="Visits by day"
              category="day"
              value="visits"
              height="160"
              .rows=${days(90)}
            ></swell-bar-chart>`,
          )}
          ${example(
            "Seven series: the seventh and those after it are gray",
            html`<swell-bar-chart
              aria-label="Sales by region"
              category="month"
              stacked
              .series=${REGIONS}
              .rows=${MONTHS}
              .format=${DOLLARS}
            ></swell-bar-chart>`,
          )}
          ${example(
            "Two bars, and height 140",
            html`<swell-bar-chart
              aria-label="Sales by month"
              category="month"
              value="sales"
              height="140"
              .rows=${MONTHS.slice(0, 2)}
            ></swell-bar-chart>`,
          )}
        </div>`,
      ),
    ),
};

export const LongAndExtreme: Story = {
  name: "Long and extreme",
  parameters: { controls: { disable: true } },
  render: () => html`
    <swell-bar-chart
      aria-label="Amounts"
      category="name"
      value="amount"
      .rows=${HARD}
      .format=${{ style: "currency", currency: "USD" }}
    ></swell-bar-chart>
  `,
};

export const Empty: Story = {
  parameters: { controls: { disable: true } },
  render: () => html`
    <swell-bar-chart
      aria-label="Sales by month"
      category="month"
      value="sales"
      .rows=${[]}
    ></swell-bar-chart>
  `,
};

export const Narrow: Story = {
  parameters: { controls: { disable: true } },
  render: () => html`
    <div style="display: grid; gap: 32px; max-width: 272px">
      ${chart(false)} ${chart(true)}
      <swell-bar-chart
        aria-label="Visits by day"
        category="day"
        value="visits"
        .rows=${days(500)}
      ></swell-bar-chart>
    </div>
  `,
};

export const RightToLeft: Story = {
  name: "Right to left",
  globals: { direction: "rtl" },
  parameters: { controls: { disable: true } },
  render: () => html`
    <swell-bar-chart
      lang="ar"
      aria-label="المبيعات حسب القناة"
      category="month"
      .series=${[
        { label: "المتجر الإلكتروني", value: "channel.online" },
        { label: "المتاجر", value: "channel.stores" },
      ]}
      .rows=${MONTHS}
      .format=${DOLLARS}
    ></swell-bar-chart>
  `,
};

/** The chart as the Swell dashboard draws it. */
export const Dashboard: Story = {
  parameters: {
    controls: { disable: true },
    // A frame of its own on the docs page, where the configuration would reach the other stories.
    docs: { story: { inline: false, iframeHeight: 640 } },
    swellConfig: BRANDS.dashboard,
  },
  render: () =>
    html`<div style="display: grid; gap: 32px">${sales}${chart(true)}</div>`,
};
