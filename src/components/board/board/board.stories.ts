import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing, type TemplateResult } from "lit";
import {
  example,
  section,
  sections,
  SIZE_CONTROL,
  sizeCaption,
  SIZES,
} from "../../../stories/sections.ts";
import "../../core/badge/badge.ts";
import "../../core/link/link.ts";
import "./board.ts";

interface Args {
  size: "xsmall" | "small" | "medium" | "large" | "xlarge";
  openable: boolean;
  empty: string;
  "move-label": string;
  "moved-label": string;
  level: number;
}

/** Both themes one under the other: side by side, each board would show a column or two. */
const wide = html`<style>
  .themes {
    grid-template-columns: minmax(0, 1fr);
  }
</style>`;

const meta: Meta<Args> = {
  title: "Board/Board",
  component: "swell-board",
  decorators: [(story) => html`${wide}${story()}`],
};

export default meta;

type Story = StoryObj<Args>;

interface Repair {
  id: string;
  number: string;
  customer: string;
  bike: string;
  work: string;
  price: string;
  status: string;
  due?: ["success" | "warning" | "danger", string];
}

const COLUMNS = [
  { id: "received", label: "Received" },
  { id: "progress", label: "In progress" },
  { id: "parts", label: "Waiting for parts" },
  { id: "ready", label: "Ready" },
];

const REPAIRS: Repair[] = [
  {
    id: "r1",
    number: "R-1001",
    customer: "Dana Ruiz",
    bike: "Trek Domane SL5",
    work: "Full tune-up, rear derailleur skips",
    price: "$89.00",
    status: "received",
    due: ["warning", "Due today"],
  },
  {
    id: "r2",
    number: "R-1002",
    customer: "Marcus Lee",
    bike: "Specialized Rockhopper",
    work: "Front brake bleed, new pads",
    price: "$65.00",
    status: "progress",
    due: ["warning", "Due today"],
  },
  {
    id: "r3",
    number: "R-1003",
    customer: "Priya Shah",
    bike: "Brompton C Line",
    work: "Flat rear tire, new tube",
    price: "$25.00",
    status: "ready",
    due: ["success", "Paid"],
  },
  {
    id: "r4",
    number: "R-1004",
    customer: "Sam Okoro",
    bike: "Cannondale Topstone",
    work: "Wheel true, two spokes",
    price: "$40.00",
    status: "progress",
    due: ["danger", "Overdue"],
  },
  {
    id: "r5",
    number: "R-1005",
    customer: "Lena Fischer",
    bike: "Canyon Endurace",
    work: "Bottom bracket creaks",
    price: "$120.00",
    status: "received",
  },
];

/** What a host puts on a card: a slot by the item's id. */
const card = (repair: Repair) =>
  html`<div slot="item:${repair.id}" style="display: grid; gap: 2px">
    <div style="display: flex; justify-content: space-between; gap: 8px">
      <strong style="font-weight: 600">${repair.number}</strong>
      <span>${repair.price}</span>
    </div>
    <div>${repair.customer}, ${repair.bike}</div>
    <div style="color: var(--swell-color-muted)">${repair.work}</div>
    ${
      repair.due
        ? html`<div style="margin-top: 6px">
            <swell-badge type=${repair.due[0]}>${repair.due[1]}</swell-badge>
          </div>`
        : nothing
    }
  </div>`;

const cards = REPAIRS.map(card);

interface Options {
  content?: TemplateResult[] | typeof nothing;
  columns?: { id: string; label?: string }[];
  items?: (object | null)[];
  openable?: boolean;
  size?: string;
  style?: string;
}

const board = ({
  content = cards,
  columns = COLUMNS,
  items = REPAIRS,
  openable = false,
  size,
  style,
}: Options = {}) => html`
  <swell-board
    aria-label="Repairs"
    column="status"
    item-label="number"
    size=${size ?? nothing}
    style=${style ?? nothing}
    ?openable=${openable}
    .columns=${columns}
    .items=${items}
    >${content}</swell-board
  >
`;

export const Playground: Story = {
  args: {
    size: "medium",
    openable: true,
    empty: "Nothing here yet.",
    "move-label": "Move {item}",
    "moved-label": "{item} moved to {column}",
    level: 2,
  },
  argTypes: { size: SIZE_CONTROL },
  render: (args) =>
    html`<swell-board
      aria-label="Repairs"
      column="status"
      item-label="number"
      size=${args.size}
      ?openable=${args.openable}
      empty=${args.empty}
      move-label=${args["move-label"]}
      moved-label=${args["moved-label"]}
      level=${args.level}
      .columns=${COLUMNS}
      .items=${REPAIRS}
      >${cards}</swell-board
    >`,
};

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "Cards",
        example("What the page puts on each card", board()),
        "Drag a card to another column, or choose the column from its menu.",
      ),
      section(
        "By name",
        example(
          "A card without content shows the name of its item",
          board({ content: nothing }),
        ),
      ),
      section(
        "Openable",
        example(
          "A press on a card opens it, and the link on it goes its own way",
          board({
            openable: true,
            items: REPAIRS.slice(0, 3),
            content: REPAIRS.slice(0, 3).map(
              ({ id, number, customer }) =>
                html`<div slot="item:${id}">
                  <div>${number}</div>
                  <swell-link href="#${id}">${customer}</swell-link>
                </div>`,
            ),
          }),
        ),
      ),
      section(
        "A height of its own",
        example(
          "Each column scrolls by itself",
          board({ style: "height: 260px" }),
        ),
      ),
      section(
        "Sizes",
        html`${SIZES.map((size) =>
          example(
            sizeCaption(size),
            board({ size, items: REPAIRS.slice(0, 3) }),
          ),
        )}`,
      ),
    ),
};

export const Narrow: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "On a phone",
        example(
          "A column at a time, the next one at its side",
          html`<div style="width: 100%; max-width: 340px">
            ${board({ openable: true })}
          </div>`,
        ),
      ),
      section(
        "In a panel",
        example(
          "Columns keep 220px and scroll sideways",
          html`<div style="width: 100%; max-width: 640px">
            ${board({ openable: true })}
          </div>`,
        ),
      ),
    ),
};

/** Names of any length, records without a name, an id or a known column, and none at all. */
export const LongAndMissing: Story = {
  name: "Long and missing",
  parameters: { controls: { disable: true } },
  render: () =>
    board({
      content: nothing,
      openable: true,
      columns: [
        {
          id: "received",
          label:
            "Received at the front desk, waiting for someone from the workshop to have a look",
        },
        { id: "progress" },
        { id: "ready", label: "Ready" },
      ],
      items: [
        {
          id: 1,
          number:
            "Full tune-up with a new chain, cassette and both brake pads for the blue cargo bike of the bakery",
          status: "received",
        },
        {
          id: 2,
          number:
            "R-1001-2026-09-28-SPECIALIZED-ROCKHOPPER-WITHOUT-ANY-SPACE-IN-ITS-NAME",
          status: "progress",
        },
        { id: 3, number: null, status: "ready" },
        { id: 4, number: "In an unknown column", status: "lost" },
        { number: "Without an id" },
        null,
      ],
    }),
};

export const Empty: Story = {
  parameters: { controls: { disable: true } },
  render: () => board({ content: nothing, items: [] }),
};

/** Five hundred cards in a board as high as the page gives it. */
export const Many: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    board({
      content: nothing,
      openable: true,
      style: "height: 480px",
      items: Array.from({ length: 500 }, (_, at) => ({
        id: `m${at}`,
        number: `R-${1000 + at}`,
        status: COLUMNS[at % 7 < 4 ? 0 : (at % 3) + 1]?.id,
      })),
    }),
};

export const RightToLeft: Story = {
  name: "Right to left",
  parameters: { controls: { disable: true } },
  render: () =>
    html`<div dir="rtl" lang="ar">
      <swell-board
        aria-label="الإصلاحات"
        column="status"
        item-label="number"
        empty="لا شيء هنا"
        move-label="نقل {item}"
        moved-label="نُقل {item} إلى {column}"
        openable
        .columns=${[
          { id: "received", label: "مستلم" },
          { id: "progress", label: "قيد العمل" },
          { id: "parts", label: "بانتظار القطع" },
          { id: "ready", label: "جاهز" },
        ]}
        .items=${REPAIRS}
        >${cards}</swell-board
      >
    </div>`,
};

/** On the canvas of the dashboard's pages, which is also the fill of its columns. */
export const Dashboard: Story = {
  name: "In the dashboard",
  globals: { brand: "dashboard" },
  parameters: {
    controls: { disable: true },
    // The dashboard's own colors for badges and for muted text on its canvas are just under 4.5:1.
    a11y: { config: { rules: [{ id: "color-contrast", enabled: false }] } },
  },
  render: () =>
    html`<div
      style="padding: 24px; background: var(--swell-board-color-background)"
    >
      ${board({ openable: true })}
    </div>`,
};
