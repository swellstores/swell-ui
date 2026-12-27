import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, svg, type TemplateResult } from "lit";
import { BRANDS } from "../../../stories/brands.ts";
import {
  example,
  grid,
  section,
  sections,
  SIZE_CONTROL,
  SIZES,
  sizeCaption,
} from "../../../stories/sections.ts";
import "../button/button.ts";
import "../divider/divider.ts";
import "./menu.ts";
import type { SwellMenu } from "./menu.ts";

interface Args {
  size: "xsmall" | "small" | "medium" | "large" | "xlarge";
  open: boolean;
  "aria-label": string;
}

const meta: Meta<Args> = {
  title: "Core/Menu",
  component: "swell-menu",
};

export default meta;

type Story = StoryObj<Args>;

const icon = (body: TemplateResult) =>
  html`<svg
    slot="start"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.75"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    ${body}
  </svg>`;

const DOTS = icon(
  svg`<circle cx="5" cy="12" r="1"></circle><circle cx="12" cy="12" r="1"></circle><circle cx="19" cy="12" r="1"></circle>`,
);
const PENCIL = icon(
  svg`<path d="M21.2 6.8a2.8 2.8 0 0 0-4-4L4 16l-1 5 5-1z"></path>`,
);
const COPY = icon(
  svg`<rect x="8" y="8" width="13" height="13" rx="2"></rect><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"></path>`,
);
const MAIL = icon(
  svg`<rect x="3" y="5" width="18" height="14" rx="2"></rect><path d="m4 7 8 6 8-6"></path>`,
);
const ARROW = icon(svg`<path d="M7 17 17 7"></path><path d="M8 7h9v9"></path>`);
const TRASH = icon(
  svg`<path d="M4 7h16"></path><path d="M9 7V4h6v3"></path><path d="m6 7 1 13h10l1-13"></path>`,
);

const items = html`
  <swell-menu-item>${PENCIL}Edit</swell-menu-item>
  <swell-menu-item>${COPY}Duplicate</swell-menu-item>
  <swell-menu-item href="#order">${ARROW}View order</swell-menu-item>
  <swell-menu-item disabled>${MAIL}Send reminder</swell-menu-item>
  <swell-divider></swell-divider>
  <swell-menu-item variant="destructive">${TRASH}Delete</swell-menu-item>
`;

const menu = (
  content: TemplateResult = items,
  { size = "medium", label = "", open = false } = {},
) => html`
  <swell-menu size=${size} aria-label=${label || "Actions"} ?open=${open}>
    <swell-button
      slot="trigger"
      type="button"
      size="small"
      variant="secondary"
      aria-label="Actions"
      >${DOTS}</swell-button
    >
    ${content}
  </swell-menu>
`;

export const Playground: Story = {
  args: { size: "medium", open: false, "aria-label": "Actions" },
  argTypes: {
    size: SIZE_CONTROL,
    "aria-label": {
      description: "The name of the menu; the name of its button by default.",
    },
  },
  render: ({ size, open, "aria-label": label }) => html`
    <div style="min-height: 360px">${menu(items, { size, open, label })}</div>
  `,
};

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "Items",
        grid(
          example("With icons, a link and a divider", menu()),
          example(
            "Labels alone",
            menu(html`
              <swell-menu-item>Rename</swell-menu-item>
              <swell-menu-item>Move to another board</swell-menu-item>
              <swell-menu-item>Archive</swell-menu-item>
            `),
          ),
        ),
        "An item fires click and closes the menu, which gives the focus back to its button. A disabled item stays in view; a link leads elsewhere.",
      ),
      section(
        "Sizes",
        grid(
          ...SIZES.map((size) =>
            example(sizeCaption(size), menu(items, { size })),
          ),
        ),
      ),
    ),
};

const open = (
  content: TemplateResult = items,
  parameters: Record<string, unknown> = {},
): Story => ({
  parameters: {
    controls: { disable: true },
    docs: { story: { inline: false, iframeHeight: 420 } },
    swellTheme: "light",
    ...parameters,
  },
  render: () => html`<div style="min-height: 360px">${menu(content)}</div>`,
  play: ({ canvasElement }) => {
    const first = canvasElement.querySelector<SwellMenu>("swell-menu");
    if (first) first.open = true;
  },
});

export const Open = open();

export const OpenDark: Story = {
  ...open(items, { swellTheme: "dark" }),
  name: "Open dark",
};

export const Long = open(html`
  <swell-menu-item
    >Send the customer a reminder of the balance before the repair is picked up
    from the workshop</swell-menu-item
  >
  ${Array.from(
    { length: 30 },
    (_, index) =>
      html`<swell-menu-item>Move to shelf ${index + 1}</swell-menu-item>`,
  )}
`);

export const RightToLeft: Story = {
  ...open(),
  name: "Right to left",
  globals: { direction: "rtl" },
};

export const Dashboard = open(items, { swellConfig: BRANDS.dashboard });

export const DashboardDark: Story = {
  ...open(items, { swellConfig: BRANDS.dashboard, swellTheme: "dark" }),
  name: "Dashboard dark",
};
