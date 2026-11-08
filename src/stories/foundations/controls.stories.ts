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
    style="width: 160px; box-sizing: border-box; border: 1px solid var(--swell-control-color-border); ${style}"
  ></div>`;

export const Shapes: StoryObj = {
  render: () =>
    sections(
      section(
        "Heights",
        grid(
          example(
            "control.small.height",
            box(
              "height: var(--swell-control-small-height); border-radius: var(--swell-control-border-radius)",
            ),
          ),
          example(
            "control.height",
            box(
              "height: var(--swell-control-height); border-radius: var(--swell-control-border-radius)",
            ),
          ),
          example(
            "control.large.height",
            box(
              "height: var(--swell-control-large-height); border-radius: var(--swell-control-border-radius)",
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
            "control.border.radius",
            box(
              "height: 56px; border-radius: var(--swell-control-border-radius)",
            ),
          ),
          example(
            "overlay.border.radius",
            box(
              "height: 56px; border-radius: var(--swell-overlay-border-radius)",
            ),
          ),
        ),
      ),
      section(
        "Focus",
        grid(
          example(
            "focus.color, focus.width, focus.offset",
            box(
              "height: 48px; border-radius: var(--swell-control-border-radius); outline: var(--swell-focus-width) solid var(--swell-focus-color); outline-offset: var(--swell-focus-offset)",
            ),
          ),
        ),
        "The outline every interactive component shows on keyboard focus.",
      ),
    ),
};
