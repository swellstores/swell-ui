import { channelDistance, contrastRatio, mixSrgb } from "./color.ts";
import {
  hexOf,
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
  "field",
  "label",
  "duration",
  "radius",
  "height",
  "family",
  "size",
  "weight",
  "tracking",
  "padding",
  "position",
  "width",
  "offset",
  "easing",
  "background",
  "foreground",
  "accent",
]);

const THEMES: Theme[] = ["light", "dark"];

export const cssVar = (name: string) => `--swell-${name.replaceAll(".", "-")}`;

/** Every problem of the contract; an empty list means it is valid. */
export function validateContract(
  contract: Contract,
  tokenFilesOnDisk: string[],
): string[] {
  return [
    ...contract.problems,
    ...checkCssNames(contract),
    ...checkAttributes(contract),
    ...[...contract.tokens.values()].flatMap((token) => [
      ...checkReferences(contract, token),
      ...checkCycles(contract, token),
      ...checkContrast(contract, token),
      ...checkMix(contract, token),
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

function colorIn(
  contract: Contract,
  name: string,
  theme: Theme,
): string | null {
  try {
    return hexOf(resolve(contract, name, theme));
  } catch {
    return null;
  }
}

function checkContrast(contract: Contract, token: Token): string[] {
  const problems: string[] = [];
  for (const pair of token.contrast) {
    const other = contract.tokens.get(pair.token);
    if (!other || other.type !== "color" || token.type !== "color") {
      problems.push(
        `${token.name}: contrast target ${pair.token} is not a color token`,
      );
      continue;
    }
    for (const theme of THEMES) {
      const a = colorIn(contract, token.name, theme);
      const b = colorIn(contract, pair.token, theme);
      if (!a || !b) continue;
      const ratio = contrastRatio(a, b);
      if (ratio < pair.ratio) {
        problems.push(
          `${token.name}: contrast with ${pair.token} is ${ratio.toFixed(2)} in the ${theme} theme, below ${pair.ratio}`,
        );
      }
    }
  }
  return problems;
}

function checkMix(contract: Contract, token: Token): string[] {
  if (!token.mix) return [];
  const problems: string[] = [];
  for (const theme of THEMES) {
    const of = colorIn(contract, token.mix.of, theme);
    const into = colorIn(contract, token.mix.into, theme);
    const actual = hexOf(
      theme === "dark" && token.dark !== undefined ? token.dark : token.value,
    );
    if (!of || !into || !actual) {
      problems.push(
        `${token.name}: the mix needs concrete colors in the ${theme} theme`,
      );
      continue;
    }
    const expected = mixSrgb(of, token.mix.amount, into);
    if (channelDistance(expected, actual) > 1) {
      problems.push(
        `${token.name}: the mix gives ${expected} in the ${theme} theme, the value is ${actual}`,
      );
    }
  }
  return problems;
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
