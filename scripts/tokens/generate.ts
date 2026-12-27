import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  REQUIRED_VARIANT_ROLES,
  VARIANT_ROLES,
} from "../../src/runtime/css.ts";
import { chain, defaultsCss } from "./compile.ts";
import {
  ATTRIBUTES,
  TOKEN_TYPES,
  type Contract,
  type Token,
} from "./contract.ts";

export const GENERATED_MODULE = "src/runtime/tokens.generated.ts";

/** The configuration path of a token or setting name: the name, under `components` for a component's. */
export function configPath(contract: Contract, name: string): string[] {
  const path = name.split(".");
  return contract.groups.get(path[0] ?? "")?.layer === "components"
    ? ["components", ...path]
    : path;
}

type TypeTree = { [key: string]: TypeTree | string };

function leafType(token: Token): string {
  switch (token.type) {
    case "color":
      return "Color";
    case "fontFamily":
      return "string | readonly string[]";
    case "fontWeight":
      return "number | string";
    case "number":
      return "number";
    default:
      return "string";
  }
}

function insert(tree: TypeTree, path: string[], leaf: string) {
  let node = tree;
  for (const key of path.slice(0, -1)) {
    const next = node[key];
    if (typeof next === "string")
      throw new Error(`${path.join(".")}: ${key} is both a value and a group`);
    node = next ?? (node[key] = {});
  }
  node[path.at(-1) as string] = leaf;
}

const propertyKey = (key: string) =>
  /^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key);

/** The key of a type's index signature, emitted as it is. */
const INDEX = /^\[.*\]$/;

function emitType(tree: TypeTree, depth: number): string {
  const pad = "  ".repeat(depth + 1);
  const lines = Object.entries(tree).map(([key, value]) =>
    INDEX.test(key)
      ? `${pad}${key}: ${value as string};`
      : `${pad}${propertyKey(key)}?: ${typeof value === "string" ? value : emitType(value, depth + 1)};`,
  );
  return `{\n${lines.join("\n")}\n${"  ".repeat(depth)}}`;
}

function configType(contract: Contract): string {
  const tree: TypeTree = {
    theme: "Theme",
    css: "string",
    // A host adds its own variants to the palette.
    color: { "[variant: string]": "Color | Variant | undefined" },
  };
  for (const token of contract.tokens.values())
    insert(tree, configPath(contract, token.name), leafType(token));
  for (const setting of contract.settings) {
    insert(
      tree,
      configPath(contract, setting.name),
      setting.values.map((v) => JSON.stringify(v)).join(" | "),
    );
  }
  return emitType(tree, 0);
}

const json = (value: unknown) => JSON.stringify(value, null, 2);

/** The source of `src/runtime/tokens.generated.ts`. */
export function generateRuntimeModule(contract: Contract): string {
  const groups = Object.fromEntries(
    [...contract.groups.values()].map((group) => [group.name, group.layer]),
  );
  const tokens = Object.fromEntries(
    [...contract.tokens.values()].map((token) => [
      token.name,
      token.unit
        ? { type: token.type, unit: token.unit }
        : { type: token.type },
    ]),
  );
  const settings = Object.fromEntries(
    contract.settings.map((setting) => [
      setting.name,
      { values: setting.values, default: setting.default },
    ]),
  );
  const attributes = Object.fromEntries(
    [...contract.groups.values()].map((group) => [
      group.name,
      group.attributes,
    ]),
  );
  const states = Object.fromEntries(
    [...contract.groups.values()]
      .filter((group) => group.states.length > 0)
      .map((group) => [group.name, group.states]),
  );
  // Each role a component draws, keyed by the role or, for a state's color, by the state and the role: `hover.background`
  const variantColors = Object.fromEntries(
    [...contract.groups.values()]
      .filter((group) => group.variants)
      .map((group) => [
        group.name,
        Object.fromEntries(
          [...contract.tokens.values()]
            .map((token) => token.name.split("."))
            .filter(([name]) => name === group.name)
            .map(([, ...path]) => {
              const state = group.states.includes(path[0] ?? "")
                ? path.shift()
                : undefined;
              const [part, role, ...rest] = path;
              if (part !== "color" || !role || rest.length) return null;
              const name = state
                ? `${group.name}.${state}.color.${role}`
                : `${group.name}.color.${role}`;
              return [state ? `${state}.${role}` : role, chain(contract, name)];
            })
            .filter((entry): entry is [string, string] => entry !== null),
        ),
      ]),
  );
  // The colors a component holds for one of the kit's variants, where it differs from the palette: button.secondary.color.accent
  const kitVariants = contract.groups.get("color")?.attributes.variant ?? [];
  const variantOwnColors: Record<
    string,
    Record<string, Record<string, string>>
  > = {};
  for (const group of contract.groups.values()) {
    if (!group.variants) continue;
    for (const variant of kitVariants) {
      // At rest by role, button.secondary.color.accent; under a state by state and role, button.secondary.hover.color.accent
      const parts: [string, string][] = [
        ["", `${group.name}.${variant}.color.`],
        ...group.states.map((state): [string, string] => [
          `${state}.`,
          `${group.name}.${variant}.${state}.color.`,
        ]),
      ];
      for (const [key, prefix] of parts)
        for (const name of contract.tokens.keys())
          if (name.startsWith(prefix))
            ((variantOwnColors[group.name] ??= {})[variant] ??= {})[
              `${key}${name.slice(prefix.length)}`
            ] = chain(contract, name);
    }
  }
  return [
    "// Generated by `npm run tokens` from the token files; edit those instead.",
    "",
    'export type Theme = "light" | "dark" | "system";',
    "export type Color = string | { light: string; dark: string };",
    "/** The palette of a variant: the kit's `secondary`, or a host's own in `color`. */",
    `export interface Variant { ${VARIANT_ROLES.map((role) => `${role}?: Color;`).join(" ")} hover?: { ${REQUIRED_VARIANT_ROLES.map((role) => `${role}?: Color;`).join(" ")} }; }`,
    `export type TokenType = ${TOKEN_TYPES.map((type) => JSON.stringify(type)).join(" | ")};`,
    `export type Attribute = ${ATTRIBUTES.map((attribute) => JSON.stringify(attribute)).join(" | ")};`,
    "",
    `export interface Config ${configType(contract)}`,
    "",
    `export const DEFAULTS_CSS: string = ${JSON.stringify(defaultsCss(contract))};`,
    "",
    `export const GROUPS: Readonly<Record<string, "global" | "components">> = ${json(groups)};`,
    "",
    `export const TOKENS: Readonly<Record<string, { readonly type: TokenType; readonly unit?: string }>> = ${json(tokens)};`,
    "",
    `export const SETTINGS: Readonly<Record<string, { readonly values: readonly string[]; readonly default: string }>> = ${json(settings)};`,
    "",
    `export const ATTRIBUTES: Readonly<Record<string, Partial<Record<Attribute, readonly string[]>>>> = ${json(attributes)};`,
    "",
    `export const STATES: Readonly<Record<string, readonly string[]>> = ${json(states)};`,
    "",
    "/** The components that take the variants of `color`: each role they draw, with the chain of their own token, which an element takes where its variant's palette is missing. */",
    `export const VARIANT_COLORS: Readonly<Record<string, Readonly<Record<string, string>>>> = ${json(variantColors)};`,
    "",
    "/** The colors a component holds for one of the kit's variants, by component, variant and role, each with its chain to the palette's color. */",
    `export const VARIANT_OWN_COLORS: Readonly<Record<string, Readonly<Record<string, Readonly<Record<string, string>>>>>> = ${json(variantOwnColors)};`,
    "",
  ].join("\n");
}

function readModule(root: string): string {
  try {
    return readFileSync(path.join(root, GENERATED_MODULE), "utf8");
  } catch {
    return "";
  }
}

/** Whether `src/runtime/tokens.generated.ts` matches the token files. */
export function isRuntimeModuleCurrent(
  root: string,
  contract: Contract,
): boolean {
  return readModule(root) === generateRuntimeModule(contract);
}

/** Writes `src/runtime/tokens.generated.ts` when it is stale; `npm run tokens` is its only writer. */
export function writeRuntimeModule(root: string, contract: Contract): boolean {
  if (isRuntimeModuleCurrent(root, contract)) return false;
  writeFileSync(
    path.join(root, GENERATED_MODULE),
    generateRuntimeModule(contract),
  );
  return true;
}
