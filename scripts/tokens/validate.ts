import { cssVar } from "../../src/runtime/css.ts";
import {
  referenceOf,
  resolve,
  type Contract,
  type Theme,
  type Token,
} from "./contract.ts";

/** Words a group uses for its parts and properties; an attribute value can't be one of them. */
const PART_AND_PROPERTY_WORDS = new Set([
  "color",
  "border",
  "font",
  "label",
  "indicator",
  "duration",
  "radius",
  "height",
  "family",
  "size",
  "weight",
  "tracking",
  "leading",
  "padding",
  "position",
  "width",
  "offset",
  "easing",
  "background",
  "foreground",
  "accent",
  "ring",
  "shadow",
  "spring",
  "fast",
  "base",
  "slow",
]);

const THEMES: Theme[] = ["light", "dark"];

/** The keys that group the configuration; a state can't be named after one. */
const SERVICE_KEYS = new Set(["variant", "size", "type", "state"]);

/** Every problem of the contract; an empty list means it is valid. */
export function validateContract(
  contract: Contract,
  tokenFilesOnDisk: string[],
): string[] {
  return [
    ...contract.problems,
    ...checkCssNames(contract),
    ...checkAttributes(contract),
    ...checkStates(contract),
    ...[...contract.tokens.values()].flatMap((token) => [
      ...checkReferences(contract, token),
      ...checkCycles(contract, token),
      ...checkUnit(token),
    ]),
    ...checkSettings(contract),
    ...checkFiles(contract, tokenFilesOnDisk),
  ];
}

function checkCssNames(contract: Contract): string[] {
  const byCss = new Map<string, string[]>();
  for (const name of contract.tokens.keys()) {
    const css = cssVar(name);
    byCss.set(css, [...(byCss.get(css) ?? []), name]);
  }
  return [...byCss]
    .filter(([, names]) => names.length > 1)
    .map(([css, names]) => `${css} is the CSS name of ${names.join(" and ")}`);
}

function checkAttributes(contract: Contract): string[] {
  const problems: string[] = [];
  for (const group of contract.groups.values()) {
    const seen = new Map<string, string>();
    for (const [attribute, values] of Object.entries(group.attributes)) {
      for (const value of values) {
        const other = seen.get(value);
        if (other)
          problems.push(
            `${group.name}: attribute value "${value}" is listed for ${other} and ${attribute}`,
          );
        seen.set(value, attribute);
        if (PART_AND_PROPERTY_WORDS.has(value)) {
          problems.push(
            `${group.name}: attribute value "${value}" of ${attribute} is a part or property name`,
          );
        } else if (
          !group.keys.includes(value) ||
          contract.tokens.has(`${group.name}.${value}`)
        ) {
          problems.push(
            `${group.name}: attribute value "${value}" of ${attribute} has no subgroup`,
          );
        }
      }
    }
  }
  return problems;
}

function checkStates(contract: Contract): string[] {
  const problems: string[] = [];
  for (const group of contract.groups.values()) {
    const attributeValues = Object.values(group.attributes).flat();
    for (const state of group.states) {
      if (SERVICE_KEYS.has(state)) {
        problems.push(`${group.name}: state "${state}" is a service key`);
      } else if (PART_AND_PROPERTY_WORDS.has(state)) {
        problems.push(
          `${group.name}: state "${state}" is a part or property name`,
        );
      } else if (attributeValues.includes(state)) {
        problems.push(
          `${group.name}: state "${state}" is also an attribute value`,
        );
      } else if (
        !group.keys.includes(state) ||
        contract.tokens.has(`${group.name}.${state}`)
      ) {
        problems.push(`${group.name}: state "${state}" has no subgroup`);
      }
    }
  }
  for (const token of contract.tokens.values()) {
    const third = token.name.split(".")[2];
    if (
      token.attribute &&
      third &&
      contract.groups.get(token.group)?.states.includes(third)
    )
      problems.push(
        `${token.name}: a state follows the group, not an attribute value`,
      );
  }
  return problems;
}

function checkReferences(contract: Contract, token: Token): string[] {
  const problems: string[] = [];
  for (const value of [token.value, token.dark]) {
    const target = referenceOf(value);
    if (!target) continue;
    const other = contract.tokens.get(target);
    if (!other) {
      problems.push(`${token.name}: references ${target}, which doesn't exist`);
      continue;
    }
    if (other.type !== token.type) {
      problems.push(
        `${token.name}: references ${target} of type ${other.type}, not ${token.type}`,
      );
    }
    if (token.layer === "global" && other.layer !== "global") {
      problems.push(
        `${token.name}: a global token references ${target}, a component token`,
      );
    }
    if (
      token.layer === "components" &&
      other.layer === "components" &&
      other.group !== token.group
    ) {
      problems.push(
        `${token.name}: references ${target}, a token of another component`,
      );
    }
    if (token.layer === "components" && token.attribute) {
      const own = token.name.replace(`.${token.attribute.value}.`, ".");
      if (target === own) {
        problems.push(
          `${token.name}: references ${target}, the group-level token of the same name; reference the palette or a global token`,
        );
      }
    }
  }
  return problems;
}

function checkCycles(contract: Contract, token: Token): string[] {
  const problems = new Set<string>();
  for (const theme of THEMES) {
    try {
      resolve(contract, token.name, theme);
    } catch (error) {
      const message = (error as Error).message;
      if (message.startsWith("reference cycle"))
        problems.add(`${token.name}: ${message}`);
    }
  }
  return [...problems];
}

function checkUnit(token: Token): string[] {
  if (token.unit === undefined) return [];
  if (token.type !== "number")
    return [
      `${token.name}: unit on a ${token.type} token; units belong to number tokens`,
    ];
  return token.unit === "em"
    ? []
    : [`${token.name}: unit "${token.unit}"; the unit is em`];
}

function checkSettings(contract: Contract): string[] {
  return contract.settings.flatMap((setting) => {
    if (setting.values.length === 0)
      return [`${setting.name}: lists no values`];
    if (!setting.values.includes(setting.default)) {
      return [
        `${setting.name}: default "${setting.default}" is not one of ${setting.values.join(", ")}`,
      ];
    }
    return setting.description ? [] : [`${setting.name}: missing description`];
  });
}

function checkFiles(contract: Contract, onDisk: string[]): string[] {
  const listed = new Set(contract.listed.map((entry) => entry.file));
  return onDisk
    .filter((file) => !listed.has(file))
    .map((file) => `${file} is not listed in resolver.json`);
}
