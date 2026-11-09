import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import font from "../../../tokens/font.json";
import "../../components/core/text/text.ts";
import { example, grid, section, sections } from "../sections.ts";
import { tokenRows } from "../tokens.ts";

const meta: Meta = {
  title: "Foundations/Typography",
  tags: ["!autodocs"],
  parameters: { controls: { disable: true } },
};

export default meta;

export const Text: StoryObj = {
  name: "Typography",
  render: () =>
    sections(
      section(
        "Text types",
        grid(
          example(
            "title",
            html`<swell-text type="title">Thank you, Ada!</swell-text>`,
          ),
          example(
            "heading",
            html`<swell-text type="heading">Order summary</swell-text>`,
          ),
          example(
            "subheading",
            html`<swell-text type="subheading">Shipping method</swell-text>`,
          ),
          example(
            "strong",
            html`<swell-text type="strong">Delivery date</swell-text>`,
          ),
          example(
            "body",
            html`<swell-text>We'll send your receipt here.</swell-text>`,
          ),
          example(
            "caption",
            html`<swell-text type="caption"
              >Only used by the courier.</swell-text
            >`,
          ),
          example(
            "footnote",
            html`<swell-text type="footnote"
              >Prices include VAT where it applies.</swell-text
            >`,
          ),
          example(
            "eyebrow",
            html`<swell-text type="eyebrow">Express checkout</swell-text>`,
          ),
          example(
            "secondary",
            html`<swell-text variant="secondary">Optional</swell-text>`,
          ),
        ),
        "The text component's types, drawn from the text tokens.",
      ),
      section(
        "Font tokens",
        grid(
          ...tokenRows(font).map((row) =>
            example(
              row.name,
              html`<code style="font-size: 12px"
                >${row.css}: ${row.default}</code
              >`,
            ),
          ),
        ),
      ),
    ),
};
