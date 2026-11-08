import { afterEach, describe, expect, it, vi } from "vitest";
import { configure, getConfig } from "../runtime/config.ts";
import { probe } from "../testing/probe.ts";
import { BRANDS } from "./brands.ts";

/** Each color the kindred brand sets, with the kit's default it replaces, as CSS. */
const COLORS: [string, string][] = [
  ["--swell-button-secondary-color-border", "var(--swell-color-border)"],
  ["--swell-radio-color-border", "var(--swell-color-border)"],
  ["--swell-link-color-accent", "var(--swell-color-accent)"],
  ["--swell-link-secondary-color-accent", "var(--swell-color-foreground)"],
  [
    "--swell-status-color-background",
    "var(--swell-color-secondary-background)",
  ],
  ["--swell-status-color-accent", "var(--swell-color-border)"],
  ["--swell-status-color-foreground", "var(--swell-color-foreground)"],
  [
    "--swell-badge-secondary-color-background",
    "var(--swell-color-secondary-background)",
  ],
  [
    "--swell-badge-secondary-color-foreground",
    "var(--swell-color-secondary-foreground)",
  ],
  [
    "--swell-color-secondary-background",
    "color-mix(in srgb, var(--swell-color-foreground) 4%, var(--swell-color-background))",
  ],
];

/** The sRGB channels of a CSS color, drawn on a canvas, so any color syntax compares. */
function channels(color: string): number[] {
  const context = document
    .createElement("canvas")
    .getContext("2d") as CanvasRenderingContext2D;
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  return [...context.getImageData(0, 0, 1, 1).data];
}

function luminance(color: string): number {
  const [r = 0, g = 0, b = 0] = channels(color).map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}

afterEach(() => {
  configure({});
  vi.restoreAllMocks();
});

describe("kindred", () => {
  const kindred = BRANDS.kindred ?? {};

  it("is a valid configuration", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    configure(kindred);
    expect(warn).not.toHaveBeenCalled();
    const applied: Record<string, unknown> = { ...getConfig() };
    delete applied.theme;
    expect(applied).toEqual(kindred);
    expect(Object.keys(kindred)).not.toHaveLength(0);
  });

  it.each(COLORS)("keeps the kit's dark value of %s", (variable, fallback) => {
    configure({ theme: "dark" });
    const kit = probe(fallback);
    configure({ ...kindred, theme: "dark" });
    const brand = channels(probe(`var(${variable})`));
    channels(kit).forEach((channel, index) =>
      expect(Math.abs(channel - (brand[index] ?? 0))).toBeLessThanOrEqual(1),
    );
  });

  it("sets links and status text at 4.5:1", () => {
    configure({ ...kindred, theme: "light" });
    const color = (name: string) => probe(`var(--swell-${name})`);
    expect(
      contrast(color("link-color-accent"), color("color-background")),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrast(color("link-secondary-color-accent"), color("color-background")),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrast(
        color("status-color-foreground"),
        color("status-color-background"),
      ),
    ).toBeGreaterThanOrEqual(4.5);
  });
});
