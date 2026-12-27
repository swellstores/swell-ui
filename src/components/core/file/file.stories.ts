import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing } from "lit";
import { BRANDS } from "../../../stories/brands.ts";
import {
  example,
  grid,
  section,
  sections,
  SIZE_CONTROL,
  sizeCaption,
  SIZES,
} from "../../../stories/sections.ts";
import "./file.ts";

interface Args {
  label: string;
  hint: string;
  error: string;
  accept: string;
  multiple: boolean;
  invalid: boolean;
  disabled: boolean;
  size: "xsmall" | "small" | "medium" | "large" | "xlarge";
}

const meta: Meta<Args> = {
  title: "Core/File",
  component: "swell-file",
};

export default meta;

type Story = StoryObj<Args>;

const file = (name: string, size: number, type = "text/csv") =>
  new File([new Uint8Array(size)], name, { type });

/** A photo stands in as a sun over a field, drawn here so the stories load nothing. */
function photo(name: string, sky: string, ground: string): File {
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  canvas.height = 320;
  const context = canvas.getContext("2d") as CanvasRenderingContext2D;
  context.fillStyle = sky;
  context.fillRect(0, 0, 480, 320);
  context.fillStyle = ground;
  context.fillRect(0, 210, 480, 110);
  context.fillStyle = "#fff6d8";
  context.beginPath();
  context.arc(290, 130, 55, 0, 7);
  context.fill();
  const bytes = atob(canvas.toDataURL("image/png").split(",")[1] as string);
  return new File(
    [Uint8Array.from(bytes, (byte) => byte.charCodeAt(0))],
    name,
    { type: "image/png" },
  );
}

const CSV = [file("costs-december.csv", 12_345)];
const PHOTO = [photo("morning.png", "#f4a261", "#2a6f6b")];
const PHOTOS = [
  ...PHOTO,
  photo("evening.png", "#6d5bd0", "#24324f"),
  file("size chart.pdf", 184_000, "application/pdf"),
];
const LONG = [
  file(
    "Supplier price list for the winter season 2026 with every change we agreed on in Oslo, final (3).csv",
    1_234_567,
  ),
];
const MANY = Array.from({ length: 40 }, (_, index) =>
  file(`part-${index + 1}.csv`, 1000 * (index + 1)),
);

const HINT = "One column with the SKU, one with the cost.";

export const Playground: Story = {
  args: {
    label: "Supplier’s CSV",
    hint: HINT,
    error: "This file has no SKU column.",
    accept: ".csv",
    multiple: false,
    invalid: false,
    disabled: false,
    size: "medium",
  },
  argTypes: { size: SIZE_CONTROL },
  render: ({
    label,
    hint,
    error,
    accept,
    multiple,
    invalid,
    disabled,
    size,
  }) => html`
    <swell-file
      style="max-width: 420px"
      label=${label}
      hint=${hint || nothing}
      error=${error || nothing}
      accept=${accept || nothing}
      ?multiple=${multiple}
      ?invalid=${invalid}
      ?disabled=${disabled}
      size=${size}
    ></swell-file>
  `,
};

const states = grid(
  example(
    "Empty, with a hint",
    html`<swell-file
      label="Supplier’s CSV"
      hint=${HINT}
      accept=".csv"
    ></swell-file>`,
  ),
  example(
    "With a file",
    html`<swell-file
      label="Supplier’s CSV"
      hint=${HINT}
      accept=".csv"
      .files=${CSV}
    ></swell-file>`,
  ),
  example(
    "With an image",
    html`<swell-file
      label="Photo"
      optional="(optional)"
      accept="image/*"
      .files=${PHOTO}
    ></swell-file>`,
  ),
  example(
    "Several files",
    html`<swell-file label="Files" multiple .files=${PHOTOS}></swell-file>`,
  ),
  example(
    "Invalid with an error",
    html`<swell-file
      label="Supplier’s CSV"
      error="Choose the supplier’s file."
      invalid
    ></swell-file>`,
  ),
  example(
    "Invalid file",
    html`<swell-file
      label="Supplier’s CSV"
      error="This file has no SKU column."
      invalid
      .files=${CSV}
    ></swell-file>`,
  ),
  example("Disabled", html`<swell-file label="Photo" disabled></swell-file>`),
  example(
    "Disabled with a file",
    html`<swell-file label="Photo" disabled .files=${PHOTO}></swell-file>`,
  ),
);

export const Overview: Story = {
  parameters: { controls: { disable: true } },
  render: () =>
    sections(
      section(
        "States",
        states,
        "The whole area opens the browser's file dialog and takes files dropped on it. One file takes the place of the words; several stand under them, each with its size and a remove button.",
      ),
      section(
        "Sizes",
        grid(
          ...SIZES.flatMap((size) => [
            example(
              sizeCaption(size),
              html`<swell-file size=${size} label="Photo"></swell-file>`,
            ),
            example(
              `${sizeCaption(size)} · with a file`,
              html`<swell-file
                size=${size}
                label="Photo"
                .files=${PHOTO}
              ></swell-file>`,
            ),
          ]),
        ),
        "The area is as high as a control of the size and its text, with a file or without one.",
      ),
      section(
        "A host's words",
        grid(
          example(
            "In German",
            html`<swell-file
              lang="de"
              label="Fotos"
              multiple
              choose-label="Dateien auswählen"
              drop-label="oder hier ablegen"
              remove-label="{name} entfernen"
              refused-label="{name} passt nicht: Hier gehen nur Bilder."
              accept="image/*"
              .files=${PHOTOS}
            ></swell-file>`,
          ),
        ),
        "Every word is an attribute, and sizes follow the language around the field.",
      ),
    ),
};

export const LongContent: Story = {
  name: "Long names and many files",
  parameters: { controls: { disable: true } },
  render: () =>
    grid(
      example(
        "A long name",
        html`<swell-file
          label="Supplier’s CSV with the costs of every product and variant of the winter season"
          .files=${LONG}
        ></swell-file>`,
      ),
      example(
        "Forty files",
        html`<swell-file label="Parts" multiple .files=${MANY}></swell-file>`,
      ),
    ),
};

export const Narrow: Story = {
  parameters: { controls: { disable: true } },
  render: () => html`
    <div style="display: grid; gap: 16px; width: 200px">
      <swell-file label="Files" multiple .files=${PHOTOS}></swell-file>
      <swell-file label="Supplier’s CSV" .files=${LONG}></swell-file>
    </div>
  `,
};

export const RightToLeft: Story = {
  name: "Right to left",
  parameters: { controls: { disable: true } },
  globals: { direction: "rtl" },
  render: () => html`
    <div lang="he" style="display: grid; gap: 16px; max-width: 360px">
      <swell-file
        label="תמונות"
        hint="עד עשר תמונות."
        multiple
        choose-label="בחירת קבצים"
        drop-label="או גרירה לכאן"
        remove-label="הסרת"
        .files=${PHOTOS}
      ></swell-file>
    </div>
  `,
};

export const Dashboard: Story = {
  parameters: { controls: { disable: true }, swellConfig: BRANDS.dashboard },
  render: () => states,
};
