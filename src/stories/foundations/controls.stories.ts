import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import { example, grid, section, sections } from "../sections.ts";

const meta: Meta = {
  title: "Foundations/Controls",
  tags: ["!autodocs"],
  parameters: { controls: { disable: true } },
};

export default meta;

const box = (style: string) =>
  html`<div
    style="width: 160px; box-sizing: border-box; border: 1px solid var(--swell-field-color-border); ${style}"
  ></div>`;

export const Shapes: StoryObj = {
  name: "Controls",
  render: () =>
    sections(
      section(
        "Heights",
        grid(
          example(
            "control.small.height",
            box(
              "height: var(--swell-control-small-height); border-radius: var(--swell-border-radius)",
            ),
          ),
          example(
            "control.height",
            box(
              "height: var(--swell-control-height); border-radius: var(--swell-border-radius)",
            ),
          ),
          example(
            "control.large.height",
            box(
              "height: var(--swell-control-large-height); border-radius: var(--swell-border-radius)",
            ),
          ),
        ),
        "Buttons and fields of each size take these heights.",
      ),
      section(
        "Radius",
        grid(
          example(
            "border.radius",
            box("height: 56px; border-radius: var(--swell-border-radius)"),
          ),
          example(
            "overlay.border.radius, overlay.shadow",
            box(
              "height: 56px; border-radius: var(--swell-overlay-border-radius); box-shadow: var(--swell-overlay-shadow) var(--swell-overlay-color-shadow)",
            ),
          ),
        ),
      ),
      section(
        "Border widths",
        grid(
          example(
            "border.width",
            box(
              "height: 48px; border-radius: var(--swell-border-radius); border-width: var(--swell-border-width)",
            ),
          ),
          example(
            "border.strong.width",
            box(
              "height: 48px; border-radius: var(--swell-border-radius); border-width: var(--swell-border-strong-width)",
            ),
          ),
          example(
            "field.ring.width",
            box(
              "height: 48px; border-radius: var(--swell-border-radius); box-shadow: 0 0 0 var(--swell-field-ring-width) var(--swell-field-focus-color-ring)",
            ),
          ),
        ),
        "Frames and lines take border.width; the borders that mark a control, such as an outline button or a radio circle, take border.strong.width; a focused or invalid outline field adds a ring of field.ring.width.",
      ),
      section(
        "Focus",
        grid(
          example(
            "focus.color, focus.width, focus.offset",
            box(
              "height: 48px; border-radius: var(--swell-border-radius); outline: var(--swell-focus-width) solid var(--swell-focus-color); outline-offset: var(--swell-focus-offset)",
            ),
          ),
        ),
        "The outline every interactive component shows on keyboard focus.",
      ),
      section(
        "Disabled",
        grid(
          example(
            "control.disabled.opacity",
            box(
              "height: 48px; border-radius: var(--swell-border-radius); background: var(--swell-color-accent); opacity: var(--swell-control-disabled-opacity)",
            ),
          ),
        ),
        "A disabled control, a disabled option and the step of a quantity at its limit fade by this opacity.",
      ),
    ),
};
