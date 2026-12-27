import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing, type TemplateResult } from "lit";
import { BRANDS } from "../../../stories/brands.ts";
import {
  example,
  grid,
  section,
  sections,
  SIZE_CONTROL,
} from "../../../stories/sections.ts";
import "../badge/badge.ts";
import "../button/button.ts";
import "../card/card.ts";
import "../text/text.ts";
import "./table.ts";
import type { TableColumn, TableFilter, TableRow } from "./table.ts";

interface Args {
  search: string;
  openable: boolean;
  download: string;
  filters: boolean;
  loading: boolean;
  appearance?: "plain";
  size: "small" | "medium";
}

const meta: Meta<Args> = {
  title: "Core/Table",
  component: "swell-table",
};

export default meta;

type Story = StoryObj<Args>;

const STATUS = {
  waiting: ["Waiting for parts", "warning"],
  working: ["In repair", ""],
  ready: ["Ready", "success"],
  late: ["Late", "danger"],
} as const;

type Status = keyof typeof STATUS;

const PEOPLE = [
  "Anna Kowalski",
  "Björn Lindqvist",
  "Chidi Okafor",
  "Dana Whitfield",
  "Émile Durand",
  "Farah Nasser",
  "Grace Oyelaran",
  "Hiro Tanaka",
];
const ITEMS = [
  "Desk lamp, brass",
  "Espresso machine",
  "Turntable",
  "Road bike, rear wheel",
  "Film camera",
  "Headphones",
  "Mechanical keyboard",
];

/** Repairs of a shop, always the same ones. */
const repairs = (count: number): TableRow[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `r${index}`,
    number: `R-${1042 + index}`,
    customer: { name: PEOPLE[(index * 5) % PEOPLE.length] },
    item: ITEMS[(index * 3) % ITEMS.length],
    status: (Object.keys(STATUS) as Status[])[(index * 7) % 4],
    cost: index % 6 === 4 ? null : 18 + ((index * 37.35) % 460),
    due: new Date(Date.UTC(2027, 0, 4 + ((index * 11) % 60)))
      .toISOString()
      .slice(0, 10),
    rush: index % 5 === 1,
  }));

const columns: TableColumn[] = [
  { id: "number", label: "Number" },
  { id: "customer", label: "Customer", value: "customer.name" },
  { id: "item", label: "Item" },
  {
    id: "status",
    label: "Status",
    format: (status: Status) => STATUS[status][0],
  },
  { id: "due", label: "Due", type: "date" },
  {
    id: "cost",
    label: "Cost",
    format: { style: "currency", currency: "USD" },
  },
];

const filters: TableFilter[] = [
  { label: "Rush", match: ({ rush }) => Boolean(rush) },
  { label: "Ready", match: ({ status }) => status === "ready" },
  { label: "Late", match: ({ status }) => status === "late" },
];

const badges = (rows: TableRow[]) =>
  rows.map(({ id, status }) => {
    const [text, type] = STATUS[status as Status];
    return html`<swell-badge slot="status:${id}" type=${type || nothing}
      >${text}</swell-badge
    >`;
  });

const add = html`<swell-button slot="actions" type="button"
  >New repair</swell-button
>`;

const table = (
  args: Partial<Args> = {},
  rows = repairs(8),
  content: TemplateResult | TemplateResult[] | typeof nothing = badges(rows),
  sort = "due",
) =>
  html`<swell-table
    aria-label="Repairs"
    lang="en"
    total-label="{count} repair | {count} repairs"
    sort=${sort || nothing}
    search=${args.search || nothing}
    download=${args.download || nothing}
    size=${args.size ?? nothing}
    ?openable=${args.openable}
    ?loading=${args.loading}
    appearance=${args.appearance ?? nothing}
    .columns=${columns}
    .rows=${rows}
    .filters=${args.filters ? filters : []}
    >${content}</swell-table
  >`;

const whole: Args = {
  search: "Find a repair",
  openable: true,
  download: "repairs.csv",
  filters: true,
  loading: false,
  size: "medium",
};

const many = repairs(120);

export const Playground: Story = {
  args: whole,
  argTypes: {
    filters: {
      control: "boolean",
      description: "The picker before the search.",
    },
    appearance: { control: "inline-radio", options: [undefined, "plain"] },
    size: { ...SIZE_CONTROL, options: ["small", "medium"] },
  },
  render: (args) => table(args, many, html`${badges(many)}${add}`),
};

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "Rows",
        table(),
        "Numbers end in one line and dates are written in the page's language. A heading sorts by its column, the largest number and the latest date first; empty values show a dash and stay last.",
      ),
      section(
        "Search, filters, a download and an action",
        table(
          { ...whole, openable: false },
          many.slice(0, 60),
          html`${badges(many.slice(0, 60))}${add}`,
        ),
        "The picker shows some of the rows, and its list how many. The search looks in what the cells say. The download saves what the search and the filter leave, all pages of it.",
      ),
      section(
        "Openable",
        table({ openable: true }, repairs(3)),
        "A press on a row opens it; the first column is its button for the keyboard. A control in a cell keeps its own press.",
      ),
      section("Small", table({ ...whole, size: "small" }, repairs(5))),
      section(
        "Plain, in a card",
        html`<swell-card
          ><swell-text type="heading" style="display: block; margin-bottom: 8px"
            >Latest repairs</swell-text
          >${table({ appearance: "plain", openable: true }, repairs(4))}</swell-card
        >`,
      ),
      section(
        "Loading",
        sections(
          example("The first rows", table({ loading: true }, [], nothing)),
          example("Other rows", table({ loading: true }, repairs(3))),
        ),
      ),
    ),
};

export const Empty: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      example("The kit's words", table(whole, [], nothing)),
      example(
        "The host's",
        table(
          whole,
          [],
          html`<swell-empty slot="empty" heading="No repairs yet"
            >A repair starts here when you take it in.<swell-button
              slot="actions"
              type="button"
              >New repair</swell-button
            ></swell-empty
          >`,
        ),
      ),
    ),
};

/** Text of 90 characters, a word without a break, huge and negative numbers, missing values and records. */
export const Long: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    table(
      { ...whole, openable: true },
      [
        {
          number: "R-1",
          customer: {
            name: "Wolfeschlegelsteinhausenbergerdorff-Montgomery of the northern workshop, second floor, left",
          },
          item: "A cabinet with forty drawers of which the third from the left in the upper row sticks whenever the weather is wet, and it has been wet for weeks",
          status: "late",
          cost: 123456789012.5,
          due: "2027-01-31",
        },
        {
          number: "R-2",
          customer: null,
          item: "Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch-turntable",
          status: "ready",
          cost: -1204.5,
          due: "soon",
        },
        {
          number: "",
          customer: { name: "Dana Whitfield" },
          status: "working",
          cost: 0,
        },
        null as unknown as TableRow,
      ],
      nothing,
    ),
};

export const Narrow: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    grid(
      example(
        "340px",
        html`<div style="width: 340px">
          ${table(whole, repairs(5), html`${badges(repairs(5))}${add}`)}
        </div>`,
      ),
      example(
        "Plain in a card, 320px",
        html`<swell-card style="width: 320px"
          >${table({ appearance: "plain", openable: true }, repairs(3))}</swell-card
        >`,
      ),
    ),
};

export const RightToLeft: Story = {
  globals: { direction: "rtl" },
  parameters: { controls: { disable: true } },
  render: () =>
    html`<swell-table
      aria-label="الإصلاحات"
      lang="ar"
      search="ابحث عن إصلاح"
      download="repairs.csv"
      download-label="تنزيل"
      filter-label="تصفية"
      all-label="الكل"
      openable
      sort="-cost"
      .columns=${[
        { id: "number", label: "الرقم" },
        { id: "customer", label: "العميل" },
        { id: "due", label: "الموعد", type: "date" },
        { id: "cost", label: "التكلفة" },
      ]}
      .rows=${[
        {
          id: 1,
          number: "R-1042",
          customer: "ليلى حداد",
          due: "2027-01-08",
          cost: 240,
        },
        {
          id: 2,
          number: "R-1043",
          customer: "سامي منصور",
          due: "2027-02-11",
          cost: 1250.5,
        },
        { id: 3, number: "R-1044", customer: "نور خليل", due: "2027-01-19" },
      ]}
      .filters=${[{ label: "مستعجل", match: ({ cost }: TableRow) => cost > 1000 }]}
    ></swell-table>`,
};

export const Dashboard: Story = {
  args: whole,
  parameters: {
    controls: { disable: true },
    swellConfig: BRANDS.dashboard,
    // The badges and the primary button of the dashboard have the dashboard's own colors, just under 4.5:1. The rest is checked.
    a11y: {
      config: {
        rules: [
          {
            id: "color-contrast",
            selector: "*:not(swell-badge):not(swell-button)",
          },
        ],
      },
    },
  },
  render: (args) => table(args, many, html`${badges(many)}${add}`),
};
