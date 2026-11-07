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

const dot = (duration: string, easing = "easing") =>
  html`<div
    class="motion-dot"
    style="width: 24px; height: 24px; border-radius: 50%; background: var(--swell-color-accent); transition: transform var(--swell-motion-duration-${duration}) var(--swell-motion-${easing})"
  ></div>`;

function play(event: Event) {
  const root = (event.currentTarget as HTMLElement).closest(".sb-page");
  for (const node of root?.querySelectorAll<HTMLElement>(".motion-dot") ?? [])
    node.style.transform = node.style.transform ? "" : "translateX(120px)";
}

export const Durations: StoryObj = {
  render: () =>
    sections(
      section(
        "Durations",
        html`<swell-button size="small" variant="secondary" @click=${play}
            >Play</swell-button
          >
          ${grid(...DURATIONS.map((duration) => example(`motion.duration.${duration}`, dot(duration))))}`,
        "Every transition takes one of these durations and an easing; with reduced motion the durations are zero.",
      ),
      section(
        "Easings",
        html`<swell-button size="small" variant="secondary" @click=${play}
            >Play</swell-button
          >
          ${grid(...EASINGS.map((easing) => example(`motion.${easing}`, dot("slow", easing))))}`,
        "motion.easing for every transition, motion.spring for pops that overshoot, such as a check.",
      ),
    ),
};
