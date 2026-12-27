/** The records and the configuration of the charts' stories. */
import type { Config } from "../components/core/index.ts";

/** Twelve months of sales, with the year before, two channels and a profit that dips under zero. */
export const MONTHS = [
  [18420, 15210, 11900, 6520, 2100],
  [17150, 16080, 10850, 6300, -1400],
  [21380, 16900, 13200, 8180, 3300],
  [22040, 18750, 13940, 8100, 2950],
  [24610, 19320, 15010, 9600, 4120],
  [23170, 21440, 14020, 9150, -800],
  [19850, 20910, 12300, 7550, -2600],
  [22460, 19870, 13880, 8580, 1450],
  [26730, 21060, 16440, 10290, 4800],
  [28190, 23980, 17900, 10290, 5210],
  [35420, 28110, 23800, 11620, 8900],
  [41260, 33540, 28140, 13120, 11300],
].map(([sales, before, online, stores, profit], index) => ({
  id: `m${index}`,
  month: `2026-${String(index + 1).padStart(2, "0")}`,
  sales,
  before,
  profit,
  channel: { online, stores },
}));

/** Visits by day from September on: a wave with a weekend dip. */
export const days = (count: number) =>
  Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(2026, 8, 1 + index));
    const weekend = [0, 6].includes(date.getUTCDay());
    return {
      id: `d${index}`,
      day: date.toISOString().slice(0, 10),
      visits: Math.round(
        420 + 130 * Math.sin(index / 9) + index * 2.4 - (weekend ? 150 : 0),
      ),
    };
  });

export const CHANNELS = [
  { id: "c1", channel: "Online store", orders: 412 },
  { id: "c2", channel: "Point of sale", orders: 186 },
  { id: "c3", channel: "Marketplace", orders: 94 },
  { id: "c4", channel: "Wholesale", orders: 38 },
];

export const PRODUCTS = [
  ["House Blend", 12480],
  ["Paper filters", 3120],
  ["Ethiopia Yirgacheffe", 9860],
  ["Pour-over kettle", 8740],
  ["Hand grinder", 7430],
  ["Cold brew bottle", 5210],
  ["Gift card", 4900],
  ["Espresso cups, set of two", 4380],
  ["Travel mug", 2760],
  ["Decaf Colombia", 2240],
  ["Cleaning brush", 640],
].map(([name, sales], index) => ({ id: `p${index}`, name, sales }));

/** Names and numbers that are too long, missing or extreme. */
export const HARD = [
  {
    id: "h1",
    name: "The very long name of a product that nobody would ever read to its end, in every size and color",
    amount: 184250000.5,
  },
  { id: "h2", name: "Loss", amount: -42000000 },
  { id: "h3", name: "", amount: 96000000 },
  { id: "h4", name: "Not measured", amount: null },
  {
    id: "h5",
    name: "Donaudampfschifffahrtsgesellschaftskapitänsmützenabzeichen",
    amount: 51000000,
  },
  { id: "h6", name: "Nothing", amount: 0 },
  { id: "h7", name: "Almost nothing", amount: 1.25 },
];

export const DOLLARS = {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
} as const;

/** What the charts take of the Swell dashboard's configuration, its `client/src/shared/ui-kit-config.js`, with the dashboard's own chart colors. */
export const DASHBOARD: Config = {
  color: {
    background: { light: "#ffffff", dark: "#131417" },
    foreground: { light: "#0e1117", dark: "#e8eaef" },
    border: { light: "#e4e7ec", dark: "#2a2c32" },
    accent: { light: "#424fff", dark: "#7480ff" },
    muted: { light: "#6a7282", dark: "#979ca8" },
    secondary: { hover: { background: { light: "#f5f6f8", dark: "#232529" } } },
  },
  font: { size: "13px" },
  border: { radius: "6px" },
  overlay: {
    border: { radius: "8px" },
    color: {
      background: { light: "#ffffff", dark: "#131417" },
      border: { light: "#d3d8e1", dark: "#3a3d45" },
      shadow: { light: "rgb(16 24 40 / 25%)", dark: "rgb(0 0 0 / 70%)" },
    },
    shadow: "0 24px 64px -16px",
  },
  chart: {
    color: {
      muted: { light: "#858d9b", dark: "#858b98" },
      border: { light: "rgb(15 18 25 / 6%)", dark: "rgb(255 255 255 / 6%)" },
      background: { light: "#f2f4f7", dark: "#1c1e21" },
    },
  },
};
