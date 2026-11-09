import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import "../../components/core/button/button.ts";
import { example, grid, section, sections } from "../sections.ts";

const meta: Meta = {
  title: "Foundations/Motion",
  tags: ["!autodocs"],
  parameters: { controls: { disable: true } },
};

export default meta;

const DURATIONS = ["fast", "base", "slow"];

const EASINGS = ["easing", "spring"];

/** A dot on a 240px track; Play moves it to the other end. */
const dot = (duration: string, easing = "easing") =>
  html`<div
    dir="ltr"
    style="width: 240px; padding: 4px; box-sizing: border-box; border-radius: 999px; background: var(--swell-color-secondary-background)"
  >
    <div
      class="motion-dot"
      style="width: 16px; height: 16px; border-radius: 50%; background: var(--swell-color-accent); transition: transform var(--swell-motion-duration-${duration}) var(--swell-motion-${easing})"
    ></div>
  </div>`;

const playButton = html`<swell-button
  size="small"
  variant="secondary"
  style="justify-self: start"
  @click=${play}
  >Play</swell-button
>`;

function play(event: Event) {
  const root = (event.currentTarget as HTMLElement).closest(".sb-section");
  for (const node of root?.querySelectorAll<HTMLElement>(".motion-dot") ?? [])
    // The spring overshoots by about a tenth, so the dots stop short of the track's end.
    node.style.transform = node.style.transform ? "" : "translateX(192px)";
}

export const Durations: StoryObj = {
  name: "Motion",
  render: () =>
    sections(
      section(
        "Durations",
        html`${playButton}
        ${grid(...DURATIONS.map((duration) => example(`motion.duration.${duration}`, dot(duration))))}`,
        "Every transition takes one of these durations and an easing; with reduced motion the durations are zero.",
      ),
      section(
        "Easings",
        html`${playButton}
        ${grid(...EASINGS.map((easing) => example(`motion.${easing}`, dot("slow", easing))))}`,
        "motion.easing for every transition, motion.spring for pops that overshoot, such as a check.",
      ),
    ),
};
