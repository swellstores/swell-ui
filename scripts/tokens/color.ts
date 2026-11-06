/** Colors as `#rrggbb`. */

function channels(hex: string): [number, number, number] {
  const value = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16)) as [
    number,
    number,
    number,
  ];
}

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.x contrast ratio of two colors. */
export function contrastRatio(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [
    number,
    number,
  ];
  return (light + 0.05) / (dark + 0.05);
}

/** `amount` of `of` mixed into `into`, per sRGB channel, as `color-mix(in srgb, of amount, into)`. */
export function mixSrgb(of: string, amount: number, into: string): string {
  const a = channels(of);
  const b = channels(into);
  return (
    "#" +
    a
      .map((c, i) => Math.round(c * amount + (b[i] ?? 0) * (1 - amount)))
      .map((c) => c.toString(16).padStart(2, "0"))
      .join("")
  );
}

/** Largest difference between two colors on one channel. */
export function channelDistance(a: string, b: string): number {
  const x = channels(a);
  const y = channels(b);
  return Math.max(...x.map((c, i) => Math.abs(c - (y[i] ?? 0))));
}
