import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import chart from "../../../tokens/chart.json";
import color from "../../../tokens/color.json";
import field from "../../../tokens/field.json";
import focus from "../../../tokens/focus.json";
import overlay from "../../../tokens/overlay.json";
import { example, grid, section, sections } from "../sections.ts";
import { tokenRows, type TokenRow } from "../tokens.ts";

const meta: Meta = {
  title: "Foundations/Colors",
  tags: ["!autodocs"],
  parameters: { controls: { disable: true } },
};

export default meta;

const swatches = (rows: TokenRow[]) =>
  grid(
    ...rows.map((row) =>
      example(
        row.name,
        html`<div
            style="width: 160px; height: 56px; border-radius: 8px; border: 1px solid var(--swell-color-border); background: var(${row.css})"
          ></div>
          <code style="font-size: 12px">${row.css}</code>`,
      ),
    ),
  );

const colors = (file: object) =>
  tokenRows(file).filter(
    (row) => row.css.includes("-color-") || row.name === "focus.color",
  );

export const Palette: StoryObj = {
  name: "Colors",
  render: () =>
    sections(
      section(
        "Palette",
        swatches(colors(color)),
        "The global palette by role. Each column shows the theme it is drawn in.",
      ),
      section(
        "Fields and focus",
        swatches([...colors(field), ...colors(focus)]),
        "The border of fields, checkboxes and radios, the fill and text of fields, labels and the focus outline.",
      ),
      section(
        "Overlays",
        swatches(colors(overlay)),
        "Surfaces that float above the page, such as the list of a select: their background, their border and dividers, and their shadow.",
      ),
      section(
        "Charts",
        swatches(colors(chart)),
        "The series of a chart in their order, told apart by color-blind people too, and the quiet parts around them.",
      ),
    ),
};
