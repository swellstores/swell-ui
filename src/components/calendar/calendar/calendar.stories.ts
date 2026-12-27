import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing, type TemplateResult } from "lit";
import { section, sections } from "../../../stories/sections.ts";
import "../../core/badge/badge.ts";
import "../../core/card/card.ts";
import "./calendar.ts";

interface Args {
  month: string;
  openable: boolean;
  addable: boolean;
  appearance: string;
  "time-zone": string;
  "first-day": string;
}

const meta: Meta<Args> = {
  title: "Calendar/Calendar",
  component: "swell-calendar",
};

export default meta;

type Story = StoryObj<Args>;

/** Both themes one under the other: side by side, each would be a narrow calendar. */
const WIDE = html`<style>
  .themes {
    grid-template-columns: minmax(0, 1fr);
  }
</style>`;

interface Booking {
  id: string;
  title: string;
  starts: string;
  ends?: string;
  state?: string;
}

const booking = (
  id: number,
  title: string,
  starts: string,
  ends?: string,
  state?: string,
): Booking => ({ id: String(id), title, starts, ends, state });

/** A shop that rents bikes and teaches how to mend them, on Pacific time. */
const BOOKINGS = [
  booking(1, "Lindqvist, 2 road bikes", "2026-12-03", "2026-12-08"),
  booking(2, "Wheel building", "2026-12-02T18:00", "2026-12-02T20:30"),
  booking(3, "Okafor, cargo bike", "2026-12-07", "2026-12-09", "warning"),
  booking(4, "Fix a flat", "2026-12-08T17:30", "2026-12-08T18:30"),
  booking(5, "Fix a flat", "2026-12-10T09:00", "2026-12-10T10:00"),
  booking(6, "Rey, tandem", "2026-12-11", "2026-12-13", "success"),
  booking(7, "Stock count", "2026-12-14", undefined, "neutral"),
  booking(8, "Wheel building", "2026-12-16T18:00", "2026-12-16T20:30"),
  booking(9, "Team ride, 8 gravel bikes", "2026-12-17", "2026-12-22"),
  booking(10, "Hart, returns late", "2026-12-18", "2026-12-21", "danger"),
  booking(11, "Marchetti, e-bike", "2026-12-19", "2026-12-20", "success"),
  booking(12, "Fix a flat", "2026-12-19T10:00", "2026-12-19T11:00"),
  booking(13, "Kids’ morning", "2026-12-19T11:30", "2026-12-19T13:00"),
  booking(14, "Silva, 2 e-bikes", "2026-12-19", "2026-12-23", "warning"),
  booking(15, "Closed", "2026-12-25", "2026-12-26", "neutral"),
  booking(16, "Winter tour, 6 bikes", "2026-12-29", "2027-01-04"),
  booking(17, "Fix a flat", "2026-12-30T17:30", "2026-12-30T18:30"),
];

interface Options {
  items?: object[] | null;
  attributes?: Partial<Args>;
  content?: TemplateResult | TemplateResult[];
  label?: string;
}

const calendar = ({
  items = BOOKINGS,
  attributes = {},
  content,
  label = "Bookings",
}: Options = {}) =>
  html`<swell-calendar
    aria-label=${label}
    month=${attributes.month ?? "2026-12"}
    from="starts"
    to="ends"
    item-label="title"
    item-type="state"
    time-zone=${attributes["time-zone"] ?? nothing}
    first-day=${attributes["first-day"] || nothing}
    ?openable=${attributes.openable ?? true}
    ?addable=${attributes.addable ?? true}
    appearance=${attributes.appearance || nothing}
    .items=${items}
    >${content}</swell-calendar
  >`;

const controls = { disable: true };

export const Playground: Story = {
  args: {
    month: "2026-12",
    openable: true,
    addable: true,
    appearance: "",
    "time-zone": "America/Los_Angeles",
    "first-day": "",
  },
  argTypes: {
    appearance: { control: "select", options: ["", "plain"] },
    "first-day": {
      control: { type: "select", labels: { "": "the reader's (default)" } },
      options: ["", "0", "1", "2", "3", "4", "5", "6"],
    },
  },
  render: (args) => html`${WIDE}${calendar({ attributes: args })}`,
};

const CLASSES = [
  { id: "knife", title: "Knife skills", starts: "2026-12-01T18:00", left: 4 },
  { id: "pasta", title: "Pasta", starts: "2026-12-03T18:30", left: 0 },
  { id: "bread", title: "Sourdough", starts: "2026-12-05T09:00", left: 2 },
  {
    id: "camp",
    title: "Pastry camp",
    starts: "2026-12-07",
    ends: "2026-12-11",
    left: 6,
  },
];

const seats = CLASSES.map(
  ({ id, title, left }) =>
    html`<span slot="item:${id}"
      ><swell-badge
        size="xsmall"
        appearance="filled"
        type=${left ? "success" : "warning"}
        >${left ? `${left} left` : "Full"}</swell-badge
      >
      ${title}</span
    >`,
);

/** Items through the current month, so today shows. */
function thisMonth(): Booking[] {
  const month = new Date().toLocaleDateString("en-CA").slice(0, 7);
  return BOOKINGS.map((each) => ({
    ...each,
    starts: each.starts.replace("2026-12", month),
    ends: each.ends?.startsWith("2026-12")
      ? each.ends.replace("2026-12", month)
      : undefined,
  }));
}

export const Overview: Story = {
  parameters: { controls },
  render: () =>
    html`${WIDE}${sections(
      section(
        "A month",
        calendar(),
        "What lasts whole days is a bar, on into the next week; what has a time is a line. A day shows three items, or four when that is all; its last line opens the others.",
      ),
      section(
        "Today",
        calendar({
          items: thisMonth(),
          attributes: { month: "", openable: false, addable: false },
        }),
        "Without month the calendar shows today's. Without openable and addable it is to read only.",
      ),
      section(
        "Content of the host's",
        calendar({ items: CLASSES, content: seats, label: "Classes" }),
        "A slot named after an item takes its label's place. What must be read comes first, as a day cuts off the end.",
      ),
      section(
        "Inside a card",
        html`<swell-card
          >${calendar({ attributes: { appearance: "plain" } })}</swell-card
        >`,
        "The plain appearance leaves out the calendar's own frame.",
      ),
    )}`,
};

export const Narrow: Story = {
  parameters: { controls },
  render: () =>
    html`<div style="max-width: 340px">
      ${sections(
        section("A small month and its list", calendar()),
        section(
          "Nothing in it",
          calendar({ items: [], attributes: { addable: false } }),
        ),
      )}
    </div>`,
};

const LONG =
  "Fitting, tune-up and test ride for the whole Donaudampfschifffahrtsgesellschaft cycling club of Regensburg";

export const Long: Story = {
  name: "Long and missing data",
  parameters: { controls },
  render: () => html`
    ${WIDE}${calendar({
      attributes: { month: "2026-08" },
      items: [
        { id: 1, title: LONG, starts: "2026-08-04", ends: "2026-08-04" },
        { id: 2, title: LONG, starts: "2026-08-05T09:15" },
        { id: 3, title: LONG, starts: "2026-07-20", ends: "2026-09-30" },
        { id: 4, title: null, starts: "2026-08-06" },
        { id: 5, starts: "2026-08-07T08:00" },
        { id: 6, title: "No day" },
        { id: 7, title: "Not a day", starts: "soon" },
        {
          id: 8,
          title: "Ends first",
          starts: "2026-08-12",
          ends: "2026-08-10",
        },
        null,
        ...Array.from({ length: 24 }, (_, index) => ({
          title: `Pick-up ${index + 1}`,
          starts: `2026-08-19T${String(index).padStart(2, "0")}:30`,
        })),
      ] as object[],
    })}
  `,
};

export const Empty: Story = {
  parameters: { controls },
  render: () => html`${WIDE}${calendar({ items: [] })}`,
};

export const YearEnd: Story = {
  name: "A year's end",
  parameters: { controls },
  render: () => html`
    ${WIDE}${calendar({
      attributes: { month: "2027-01", "first-day": "1" },
      items: [
        ...BOOKINGS,
        booking(20, "Inventory", "2026-12-31", "2027-01-01", "neutral"),
        booking(21, "New Year’s ride", "2027-01-01T11:00"),
      ],
    })}
  `,
};

export const Languages: Story = {
  parameters: { controls },
  render: () => html`
    ${WIDE}
    <div lang="de">
      <swell-calendar
        aria-label="Buchungen"
        month="2026-12"
        from="starts"
        to="ends"
        item-label="title"
        item-type="state"
        first-day="1"
        addable
        previous-label="Voriger Monat"
        next-label="Nächster Monat"
        today-label="Heute"
        more-label="noch {count}"
        add-label="Hinzufügen am {day}"
        .items=${BOOKINGS}
      ></swell-calendar>
    </div>
  `,
};

export const RightToLeft: Story = {
  name: "Right to left",
  parameters: { controls },
  render: () => html`
    ${WIDE}
    <div dir="rtl" lang="ar-EG">
      <swell-calendar
        aria-label="الحجوزات"
        month="2026-12"
        from="starts"
        to="ends"
        item-label="title"
        item-type="state"
        openable
        addable
        previous-label="الشهر السابق"
        next-label="الشهر التالي"
        today-label="اليوم"
        more-label="+{count}"
        add-label="إضافة في {day}"
        .items=${BOOKINGS.map((each, index) => ({
          ...each,
          title: ["دراجتان", "ورشة العجلات", "دراجة كهربائية"][index % 3],
        }))}
      ></swell-calendar>
    </div>
  `,
};

/** The day's list open over the month, which only one theme shows at a time. */
export const DayList: Story = {
  name: "The list of a day",
  parameters: { controls, swellTheme: "light" },
  render: () => html`${WIDE}${calendar()}`,
  play: ({ canvasElement }) => {
    canvasElement
      .querySelector("swell-calendar")
      ?.shadowRoot?.querySelector<HTMLElement>(".more")
      ?.click();
  },
};

export const Dashboard: Story = {
  name: "In the dashboard",
  globals: { brand: "dashboard" },
  parameters: { controls },
  render: () => html`${WIDE}${calendar()}`,
};
