import { readFileSync } from "node:fs";
import path from "node:path";

export const EXTENSION = "is.swell.ui";
export const TOKEN_TYPES = [
  "color",
  "dimension",
  "fontFamily",
  "fontWeight",
  "number",
  "duration",
  "cubicBezier",
  "shadow",
] as const;
export const ATTRIBUTES = ["variant", "size", "type"] as const;

export type TokenType = (typeof TOKEN_TYPES)[number];
export type Attribute = (typeof ATTRIBUTES)[number];
export type Layer = "global" | "components";
export type Theme = "light" | "dark";

export interface Token {
  name: string;
  group: string;
  layer: Layer;
  file: string;
  attribute?: { name: Attribute; value: string };
  type: TokenType;
  value: unknown;
  dark?: unknown;
  description: string;
  unit?: string;
}

export interface Setting {
  name: string; // 'button.secondary.appearance'
  node: string; // 'button.secondary'
  description: string;
  values: string[];
  default: string;
}

export interface Group {
  name: string;
  layer: Layer;
  file: string;
  attributes: Partial<Record<Attribute, string[]>>;
  /** The states with their own tokens, such as `hover`: `field.hover.color.border`. */
  states: string[];
  /** The component takes the variants of `color`: `variant="secondary"` points its colors to `color.secondary`. */
  variants: boolean;
  /** Keys of the group's own level: parts, properties, attribute and state subgroups. */
  keys: string[];
}

export interface Contract {
  groups: Map<string, Group>;
  tokens: Map<string, Token>;
  settings: Setting[];
  /** Files `resolver.json` lists, by set. */
  listed: { file: string; set: Layer | "dark" }[];
  /** Problems found while loading: shape, names, files. */
  problems: string[];
}

/** Reads a JSON file by its path relative to the root; `undefined` when the file is missing. */
export type ReadJson = (file: string) => unknown;

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const swell = (node: Json): Json => {
  const extensions = node.$extensions;
  if (!isObject(extensions)) return {};
  const own = extensions[EXTENSION];
  return isObject(own) ? own : {};
};

export function readJsonFrom(root: string): ReadJson {
  return (file) => {
    let text: string;
    try {
      text = readFileSync(path.join(root, file), "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
      throw error;
    }
    try {
      return JSON.parse(text) as unknown;
    } catch (error) {
      throw new Error(`${file}: ${(error as Error).message}`, { cause: error });
    }
  };
}

function refs(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  return list.flatMap((item) =>
    isObject(item) && typeof item.$ref === "string" ? [item.$ref] : [],
  );
}

function expectedGroup(file: string): string {
  const base = path.basename(file);
  return file.startsWith("tokens/")
    ? base.replace(/(\.dark)?\.json$/, "")
    : path.basename(path.dirname(file));
}

/** Loads the token contract that `resolver.json` describes. */
export function loadContract(
  root: string,
  read: ReadJson = readJsonFrom(root),
): Contract {
  const contract: Contract = {
    groups: new Map(),
    tokens: new Map(),
    settings: [],
    listed: [],
    problems: [],
  };
  const resolver = read("resolver.json");
  if (!isObject(resolver)) {
    contract.problems.push("resolver.json is missing");
    return contract;
  }
  const sets = isObject(resolver.sets) ? resolver.sets : {};
  const theme =
    isObject(resolver.modifiers) && isObject(resolver.modifiers.theme)
      ? resolver.modifiers.theme
      : {};
  const contexts = isObject(theme.contexts) ? theme.contexts : {};

  for (const layer of ["global", "components"] as const) {
    const set = sets[layer];
    for (const file of refs(isObject(set) ? set.sources : undefined)) {
      contract.listed.push({ file, set: layer });
      loadBase(contract, file, layer, read(file));
    }
  }
  for (const file of refs(contexts.dark)) {
    contract.listed.push({ file, set: "dark" });
    loadDark(contract, file, read(file));
  }
  return contract;
}

function groupsOf(
  contract: Contract,
  file: string,
  data: unknown,
): [string, Json][] {
  if (data === undefined) {
    contract.problems.push(`${file} is listed in resolver.json but missing`);
    return [];
  }
  if (!isObject(data)) {
    contract.problems.push(`${file}: expected an object`);
    return [];
  }
  const entries = Object.entries(data).filter(([key]) => !key.startsWith("$"));
  if (entries.length !== 1) {
    contract.problems.push(
      `${file}: holds ${entries.length} groups; a file holds one group`,
    );
  }
  const expected = expectedGroup(file);
  for (const [name] of entries) {
    if (name !== expected)
      contract.problems.push(
        `${file}: holds the group "${name}", expected "${expected}"`,
      );
  }
  return entries.filter((entry): entry is [string, Json] => isObject(entry[1]));
}

function loadBase(
  contract: Contract,
  file: string,
  layer: Layer,
  data: unknown,
) {
  for (const [name, node] of groupsOf(contract, file, data)) {
    const existing = contract.groups.get(name);
    if (existing) {
      contract.problems.push(
        existing.layer === layer
          ? `${name}: defined in ${existing.file} and ${file}`
          : `${name}: a global group and a component share the name`,
      );
      continue;
    }
    const attributes: Group["attributes"] = {};
    const declared = swell(node).attributes;
    if (isObject(declared)) {
      for (const [attribute, values] of Object.entries(declared)) {
        if (!(ATTRIBUTES as readonly string[]).includes(attribute)) {
          contract.problems.push(
            `${name}: unknown attribute "${attribute}" in attributes`,
          );
          continue;
        }
        attributes[attribute as Attribute] = Array.isArray(values)
          ? values.map(String)
          : [];
      }
    }
    for (const key of Object.keys(swell(node))) {
      if (!["attributes", "states", "settings", "variants"].includes(key))
        contract.problems.push(`${name}: the "${key}" extension is unknown`);
    }
    const declaredStates = swell(node).states;
    const states = Array.isArray(declaredStates)
      ? declaredStates.map(String)
      : [];
    const keys = Object.keys(node).filter((key) => !key.startsWith("$"));
    const variants = swell(node).variants === true;
    const group: Group = {
      name,
      layer,
      file,
      attributes,
      states,
      variants,
      keys,
    };
    contract.groups.set(name, group);
    walkBase(contract, group, node, [name]);
  }
}

function attributeOf(
  group: Group,
  key: string | undefined,
): Token["attribute"] {
  if (key === undefined) return undefined;
  for (const [name, values] of Object.entries(group.attributes)) {
    if (values.includes(key)) return { name: name as Attribute, value: key };
  }
  return undefined;
}

function walkBase(
  contract: Contract,
  group: Group,
  node: Json,
  trail: string[],
) {
  const nodeName = trail.join(".");
  const settings = swell(node).settings;
  if (isObject(settings)) {
    for (const [key, setting] of Object.entries(settings)) {
      const s = isObject(setting) ? setting : {};
      contract.settings.push({
        name: `${nodeName}.${key}`,
        node: nodeName,
        description: typeof s.description === "string" ? s.description : "",
        values: Array.isArray(s.values) ? s.values.map(String) : [],
        default: typeof s.default === "string" ? s.default : "",
      });
    }
  }
  for (const [key, child] of Object.entries(node)) {
    if (key.startsWith("$") || !isObject(child)) continue;
    const childTrail = [...trail, key];
    if ("$value" in child) addToken(contract, group, child, childTrail);
    else walkBase(contract, group, child, childTrail);
  }
}

function addToken(
  contract: Contract,
  group: Group,
  node: Json,
  trail: string[],
) {
  const name = trail.join(".");
  if (contract.tokens.has(name)) {
    contract.problems.push(`${name}: defined twice`);
    return;
  }
  for (const field of ["$type", "$value", "$description"]) {
    if (!(field in node)) contract.problems.push(`${name}: missing ${field}`);
  }
  if (!(TOKEN_TYPES as readonly unknown[]).includes(node.$type)) {
    contract.problems.push(
      `${name}: unknown $type ${JSON.stringify(node.$type)}`,
    );
  }
  const own = swell(node);
  for (const key of Object.keys(own)) {
    if (key !== "unit")
      contract.problems.push(
        `${name}: the "${key}" extension is unknown; a default is a value or a reference`,
      );
  }
  const attribute = attributeOf(group, trail[1]);
  contract.tokens.set(name, {
    name,
    group: group.name,
    layer: group.layer,
    file: group.file,
    ...(attribute ? { attribute } : {}),
    type: node.$type as TokenType,
    value: node.$value,
    description: typeof node.$description === "string" ? node.$description : "",
    ...(own.unit !== undefined
      ? {
          unit:
            typeof own.unit === "string" ? own.unit : JSON.stringify(own.unit),
        }
      : {}),
  });
}

function loadDark(contract: Contract, file: string, data: unknown) {
  for (const [name, node] of groupsOf(contract, file, data))
    walkDark(contract, file, node, [name]);
}

function walkDark(
  contract: Contract,
  file: string,
  node: Json,
  trail: string[],
) {
  for (const [key, child] of Object.entries(node)) {
    if (key.startsWith("$") || !isObject(child)) continue;
    const childTrail = [...trail, key];
    if (!("$value" in child)) {
      walkDark(contract, file, child, childTrail);
      continue;
    }
    const name = childTrail.join(".");
    const token = contract.tokens.get(name);
    if (!token) {
      contract.problems.push(`${name} in ${file} has no base token`);
      continue;
    }
    if ("$type" in child && child.$type !== token.type) {
      contract.problems.push(
        `${name}: dark value has $type ${String(child.$type)}, the base token ${token.type}`,
      );
    }
    token.dark = child.$value;
  }
}

/** The token a `{reference}` value points to, or `null` for a concrete value. */
export function referenceOf(value: unknown): string | null {
  return typeof value === "string" && /^\{[^}]+\}$/.test(value)
    ? value.slice(1, -1)
    : null;
}

/** The concrete value of a token in a theme; throws on a missing reference or a cycle. */
export function resolve(
  contract: Contract,
  name: string,
  theme: Theme,
  seen: string[] = [],
): unknown {
  if (seen.includes(name))
    throw new Error(`reference cycle ${[...seen, name].join(" → ")}`);
  const token = contract.tokens.get(name);
  if (!token)
    throw new Error(
      `${seen.at(-1) ?? name}: references ${name}, which doesn't exist`,
    );
  const value =
    theme === "dark" && token.dark !== undefined ? token.dark : token.value;
  const target = referenceOf(value);
  return target ? resolve(contract, target, theme, [...seen, name]) : value;
}

/** The `#rrggbb` of a color value. */
export function hexOf(value: unknown): string | null {
  return isObject(value) && typeof value.hex === "string" ? value.hex : null;
}
