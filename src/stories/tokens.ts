import { cssVar } from "../runtime/css.ts";

export interface TokenRow {
  name: string;
  css: string;
  default: string;
  description: string;
}

export interface SettingRow {
  name: string;
  values: string[];
  default: string;
  description: string;
}

type Node = Record<string, unknown>;

const isNode = (value: unknown): value is Node =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** A string field of a token file, or "" when it is missing. */
const text = (value: unknown): string =>
  typeof value === "string" || typeof value === "number" ? String(value) : "";

/** A token's default as written in its file: a reference, a measure, a color or a list. */
function show(value: unknown): string {
  if (typeof value === "string" || typeof value === "number")
    return String(value);
  if (Array.isArray(value)) return value.join(", ");
  if (isNode(value)) {
    if (typeof value.hex === "string")
      return typeof value.alpha === "number" && value.alpha < 1
        ? `${value.hex} / ${Math.round(value.alpha * 100)}%`
        : value.hex;
    if ("value" in value) return `${text(value.value)}${text(value.unit)}`;
    if ("offsetX" in value)
      return [
        value.offsetX,
        value.offsetY,
        value.blur,
        value.spread,
        value.color,
      ]
        .map(show)
        .join(" ");
  }
  return JSON.stringify(value);
}

function walk(
  node: Node,
  trail: string[],
  visit: (node: Node, trail: string[]) => void,
) {
  visit(node, trail);
  for (const [key, child] of Object.entries(node))
    if (!key.startsWith("$") && isNode(child))
      walk(child, [...trail, key], visit);
}

/** Every token of a token file, with its CSS variable and default. */
export function tokenRows(file: object): TokenRow[] {
  const rows: TokenRow[] = [];
  walk(file as Node, [], (node, trail) => {
    if (!("$value" in node)) return;
    const name = trail.join(".");
    rows.push({
      name,
      css: cssVar(name),
      default: show(node.$value),
      description: text(node.$description),
    });
  });
  return rows;
}

/** Every setting of a token file. */
export function settingRows(file: object): SettingRow[] {
  const rows: SettingRow[] = [];
  walk(file as Node, [], (node, trail) => {
    const extensions = node.$extensions;
    const own = isNode(extensions) ? extensions["is.swell.ui"] : undefined;
    const settings = isNode(own) ? own.settings : undefined;
    if (!isNode(settings)) return;
    for (const [key, setting] of Object.entries(settings)) {
      if (!isNode(setting)) continue;
      rows.push({
        name: [...trail, key].join("."),
        values: Array.isArray(setting.values) ? setting.values.map(String) : [],
        default: text(setting.default),
        description: text(setting.description),
      });
    }
  });
  return rows;
}

/** The token and setting tables of a component's Docs page, in markdown. */
export function tokensMarkdown(file: object | undefined): string {
  if (!file) return "This component reads only global tokens; see Foundations.";
  const tokens = tokenRows(file)
    .map(
      (row) =>
        `| \`${row.name}\`<br>\`${row.css}\` | \`${row.default}\` | ${row.description} |`,
    )
    .join("\n");
  const settings = settingRows(file)
    .map(
      (row) =>
        `| \`${row.name}\` | ${row.values.map((value) => `\`${value}\``).join(", ")} | \`${row.default}\` | ${row.description} |`,
    )
    .join("\n");
  return [
    "### Tokens",
    "| Token | Default | Description |\n|---|---|---|",
    tokens,
    settings
      ? `### Settings\n| Setting | Values | Default | Description |\n|---|---|---|---|\n${settings}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}
