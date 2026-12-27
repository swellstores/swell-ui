import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import { BRANDS } from "../../../stories/brands.ts";
import { DOLLARS, HARD, PRODUCTS } from "../../../stories/chart-samples.ts";
import { section, sections } from "../../../stories/sections.ts";
import "./bar-list.ts";

interface Args {
  records: number;
  limit: number;
}

const meta: Meta<Args> = {
  title: "Chart/Bar list",
  component: "swell-bar-list",
};

export default meta;

type Story = StoryObj<Args>;

const products = html`<swell-bar-list
  aria-label="Best products"
  category="name"
  value="sales"
  .rows=${PRODUCTS}
  .format=${DOLLARS}
></swell-bar-list>`;

export const Playground: Story = {
  args: { records: 11, limit: 8 },
  argTypes: {
    records: { control: { type: "range", min: 0, max: 11 } },
    limit: { control: { type: "range", min: 1, max: 11 } },
  },
  render: ({ records, limit }) => html`
    <swell-bar-list
      aria-label="Best products"
      category="name"
      value="sales"
      limit=${limit}
      .rows=${PRODUCTS.slice(0, records)}
      .format=${DOLLARS}
    ></swell-bar-list>
  `,
};

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "Best products",
        products,
        "The largest first, whatever the order of the records. After eight of them, a button shows the rest.",
      ),
      section(
        "The best three",
        html`<swell-bar-list
          aria-label="Best products"
          category="name"
          value="sales"
          limit="3"
          more-label="All products"
          less-label="Only the best"
          .rows=${PRODUCTS}
          .format=${DOLLARS}
        ></swell-bar-list>`,
        "limit sets how many show at first, and more-label and less-label name the button.",
      ),
    ),
};

export const LongAndExtreme: Story = {
  name: "Long and extreme",
  parameters: { controls: { disable: true } },
  render: () => html`
    <swell-bar-list
      aria-label="Amounts"
      category="name"
      value="amount"
      .rows=${HARD}
      .format=${{ style: "currency", currency: "USD" }}
    ></swell-bar-list>
  `,
};

export const Empty: Story = {
  parameters: { controls: { disable: true } },
  render: () => html`
    <swell-bar-list
      aria-label="Best products"
      category="name"
      value="sales"
      .rows=${[]}
    ></swell-bar-list>
  `,
};

export const Narrow: Story = {
  parameters: { controls: { disable: true } },
  render: () => html`
    <div style="display: grid; gap: 32px; max-width: 272px">
      ${products}
      <swell-bar-list
        aria-label="Amounts"
        category="name"
        value="amount"
        .rows=${HARD}
        .format=${{ style: "currency", currency: "USD" }}
      ></swell-bar-list>
    </div>
  `,
};

export const RightToLeft: Story = {
  name: "Right to left",
  globals: { direction: "rtl" },
  parameters: { controls: { disable: true } },
  render: () => products,
};

/** The list as the Swell dashboard draws it. */
export const Dashboard: Story = {
  parameters: {
    controls: { disable: true },
    // A frame of its own on the docs page, where the configuration would reach the other stories.
    docs: { story: { inline: false, iframeHeight: 420 } },
    swellConfig: BRANDS.dashboard,
  },
  render: () => products,
};
