import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing } from "lit";
import { BRANDS } from "../../../stories/brands.ts";
import { days, DOLLARS, HARD, MONTHS } from "../../../stories/chart-samples.ts";
import { example, section, sections } from "../../../stories/sections.ts";
import "./line-chart.ts";

interface Args {
  points: number;
  compare: string;
  severalSeries: boolean;
  height: number;
}

const meta: Meta<Args> = {
  title: "Chart/Line chart",
  component: "swell-line-chart",
};

export default meta;

type Story = StoryObj<Args>;

const CHANNELS = [
  { label: "Online", value: "channel.online" },
  { label: "Stores", value: "channel.stores" },
];

const sales = html`<swell-line-chart
  aria-label="Sales by month"
  category="month"
  value="sales"
  .rows=${MONTHS}
  .format=${DOLLARS}
></swell-line-chart>`;

const compared = html`<swell-line-chart
  aria-label="Sales by month"
  category="month"
  value="sales"
  value-label="This year"
  compare="before"
  compare-label="Last year"
  .rows=${MONTHS}
  .format=${DOLLARS}
></swell-line-chart>`;

export const Playground: Story = {
  args: { points: 12, compare: "before", severalSeries: false, height: 240 },
  argTypes: {
    points: { control: { type: "range", min: 0, max: 12 } },
  },
  render: ({ points, compare, severalSeries, height }) => html`
    <swell-line-chart
      aria-label="Sales by month"
      category="month"
      value="sales"
      compare=${compare || nothing}
      value-label="This year"
      compare-label="Last year"
      height=${height}
      .series=${severalSeries ? CHANNELS : null}
      .rows=${MONTHS.slice(0, points)}
      .format=${DOLLARS}
    ></swell-line-chart>
  `,
};

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "One line",
        html`<swell-line-chart
          aria-label="Visits by day"
          category="day"
          value="visits"
          .rows=${days(90)}
        ></swell-line-chart>`,
        "The line stands on its own color, and its last point has a dot. The pointer, a finger and the arrow keys show the values of one point.",
      ),
      section(
        "With the earlier period",
        compared,
        "compare draws the earlier period as a dashed line; value-label and compare-label name the two.",
      ),
      section(
        "Several series",
        html`<swell-line-chart
          aria-label="Sales by channel"
          category="month"
          .series=${[...CHANNELS, { label: "Profit", value: "profit" }]}
          .rows=${MONTHS}
          .format=${DOLLARS}
        ></swell-line-chart>`,
        "Six series have a color of their own; a legend names them. Numbers under zero go under a stronger line.",
      ),
      section(
        "Missing values and heights",
        html`<div style="display: grid; gap: 24px">
          ${example(
            "A missing value leaves a gap, and a value alone shows as a dot; height 140",
            html`<swell-line-chart
              aria-label="Visits by day"
              category="day"
              height="140"
              .value=${(row: { day: string; visits: number }) =>
                ["2026-09-08", "2026-09-09", "2026-09-11"].includes(row.day)
                  ? null
                  : row.visits}
              .rows=${days(21)}
            ></swell-line-chart>`,
          )}
          ${example(
            "One record",
            html`<swell-line-chart
              aria-label="Sales by month"
              category="month"
              value="sales"
              height="140"
              .rows=${MONTHS.slice(0, 1)}
            ></swell-line-chart>`,
          )}
        </div>`,
      ),
    ),
};

export const LongAndExtreme: Story = {
  name: "Long and extreme",
  parameters: { controls: { disable: true } },
  render: () => html`
    <swell-line-chart
      aria-label="Amounts"
      category="name"
      compare="amount"
      compare-label="The same period of the year before, without the returns that came in later"
      value-label="Everything the store sold online, in the app and in the marketplaces"
      .value=${(row: { amount: number | null }) =>
        row.amount === null ? null : row.amount / 2 + 20000000}
      .rows=${HARD}
      .format=${{ style: "currency", currency: "USD" }}
    ></swell-line-chart>
  `,
};

export const Empty: Story = {
  parameters: { controls: { disable: true } },
  render: () => html`
    <swell-line-chart
      aria-label="Sales by month"
      category="month"
      value="sales"
      empty="No sales in this period."
      .rows=${[]}
    ></swell-line-chart>
  `,
};

export const Narrow: Story = {
  parameters: { controls: { disable: true } },
  render: () => html`
    <div style="display: grid; gap: 32px; max-width: 272px">
      ${compared}
      <swell-line-chart
        aria-label="Visits by day"
        category="day"
        value="visits"
        .rows=${days(500)}
      ></swell-line-chart>
    </div>
  `,
};

export const RightToLeft: Story = {
  name: "Right to left",
  globals: { direction: "rtl" },
  parameters: { controls: { disable: true } },
  render: () => html`
    <swell-line-chart
      lang="ar"
      aria-label="المبيعات حسب الشهر"
      category="month"
      value="sales"
      value-label="هذا العام"
      compare="before"
      compare-label="العام الماضي"
      .rows=${MONTHS}
      .format=${DOLLARS}
    ></swell-line-chart>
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
    html`<div style="display: grid; gap: 32px">${sales}${compared}</div>`,
};
