import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "./color.ts";
import { hexOf, loadContract, resolve, type Theme } from "./contract.ts";

/**
 * The kit's defaults meet WCAG 2.2 AA in both themes: 4.5:1 for text, 3:1 for the parts of the interface.
 * axe checks the text as it is drawn in every story; these pairs also cover what axe doesn't see.
 */
const PAIRS: [string, string, number][] = [
  ["color.foreground", "color.background", 4.5],
  ["color.secondary.foreground", "color.background", 4.5],
  ["color.secondary.foreground", "color.secondary.background", 4.5],
  ["color.secondary.accent", "color.background", 4.5],
  ["color.secondary.accent", "color.secondary.background", 4.5],
  ["color.accent", "color.background", 4.5],
  ["color.danger", "color.background", 4.5],
  ["color.success", "color.background", 3],
  ["color.success", "color.secondary.background", 3],
  ["color.warning", "color.background", 3],
  ["field.label.color.foreground", "color.background", 4.5],
  ["button.color.foreground", "button.color.background", 4.5],
  ["status.color.foreground", "status.color.background", 4.5],
  ["badge.color.foreground", "badge.color.background", 4.5],
  ["badge.color.accent", "color.background", 4.5],
  ["chip.color.foreground", "chip.color.background", 4.5],
  ["chip.color.accent", "chip.color.background", 3],
  ["field.color.border", "color.background", 3],
  ["field.color.border", "color.secondary.background", 3],
  ["field.hover.color.border", "color.background", 3],
  ["focus.color", "color.background", 3],
  ["radio.color.foreground", "color.accent", 3],
  ["color.destructive.foreground", "color.destructive.background", 4.5],
  ["checkbox.color.foreground", "color.accent", 3],
  ["checkbox.label.color.foreground", "color.background", 4.5],
  ["switch.label.color.foreground", "color.background", 4.5],
  ["radio.segmented.color.foreground", "color.secondary.background", 4.5],
  ["radio.segmented.color.ring", "color.secondary.background", 3],
  ["stats.success.color.foreground", "color.background", 4.5],
  ["status.danger.color.accent", "color.background", 4.5],
  ["status.danger.color.accent", "status.color.background", 3],
  ["status.success.color.accent", "color.background", 3],
  ["status.success.color.accent", "status.color.background", 3],
  ["status.warning.color.accent", "color.background", 3],
  ["status.warning.color.accent", "status.color.background", 3],
  ...["1", "2", "3", "4", "5", "6", "muted"].flatMap(
    (key): [string, string, number][] => [
      [`chart.color.${key}`, "color.background", 3],
      [`chart.color.${key}`, "color.secondary.background", 3],
    ],
  ),
];

const contract = loadContract(
  fileURLToPath(new URL("../../", import.meta.url)),
);
const color = (name: string, theme: Theme) =>
  hexOf(resolve(contract, name, theme)) ?? "";

describe("default contrast", () => {
  for (const theme of ["light", "dark"] as const) {
    it.each(PAIRS)(`${theme}: %s on %s reaches %s:1`, (front, back, ratio) => {
      expect(
        contrastRatio(color(front, theme), color(back, theme)),
      ).toBeGreaterThanOrEqual(ratio);
    });
  }
});
