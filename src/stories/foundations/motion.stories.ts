import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html, nothing } from "lit";
import "../../components/core/button/button.ts";
import "../../components/core/skeleton/skeleton.ts";
import { example, grid, section, sections } from "../sections.ts";

const meta: Meta = {
  title: "Foundations/Motion",
  tags: ["!autodocs"],
  parameters: { controls: { disable: true } },
};

export default meta;

const DURATIONS = ["fast", "base", "slow"];

/** The spring overshoots by about a tenth of its way: 18px of room on each side of a 180px way. */
const SPRING_ROOM = 18;

/** The ring that marks where a spring's dot comes to rest. */
const TARGET =
  "position: absolute; top: 4px; width: 16px; height: 16px; box-sizing: border-box; border: 1.5px solid var(--swell-color-border); border-radius: 50%";

/**
 * A dot on a 240px track; Play moves it to the other end and back.
 * With `room`, the dot rests that far from each end, on a marked target, so a spring's overshoot stays on the track.
 */
const dot = (duration: string, easing = "easing", room = 0) =>
  html`<div
    dir="ltr"
    style="position: relative; width: 240px; padding: 4px ${4 + room}px; box-sizing: border-box; border-radius: 999px; background: var(--swell-color-secondary-background)"
  >
    ${
      room
        ? html`<span style="${TARGET}; left: ${4 + room}px"></span
            ><span style="${TARGET}; right: ${4 + room}px"></span>`
        : nothing
    }
    <div
      class="motion-dot"
      data-travel=${240 - 8 - 2 * room - 16}
      style="position: relative; width: 16px; height: 16px; border-radius: 50%; background: var(--swell-color-accent); transition: transform var(--swell-motion-duration-${duration}) var(--swell-motion-${easing})"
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
    node.style.transform = node.style.transform
      ? ""
      : `translateX(${node.dataset.travel}px)`;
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
        "Continuous motion",
        grid(
          example(
            "motion.duration.loop",
            html`<swell-skeleton style="width: 160px"></swell-skeleton>`,
          ),
          example(
            "motion.duration.loop × ⅔",
            html`<swell-button loading>Pay</swell-button>`,
          ),
        ),
        "A continuous motion runs at linear speed for motion.duration.loop: a skeleton shimmers once per period, and the spinner of a loading button turns in two thirds of it.",
      ),
      section(
        "Easings",
        html`${playButton}
        ${grid(example("motion.easing", dot("slow")), example("motion.spring", dot("slow", "spring", SPRING_ROOM)))}`,
        "motion.easing for every transition, motion.spring for pops that overshoot, such as a check.",
      ),
    ),
};
