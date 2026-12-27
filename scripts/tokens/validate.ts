import {
  cssVar,
  REQUIRED_VARIANT_ROLES,
  VARIANT_ROLES,
} from "../../src/runtime/css.ts";
import { SHADOW_GEOMETRY } from "./compile.ts";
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
  "backdrop",
  "chevron",
  "circle",
  "error",
  "list",
  "track",
  "growth",
  "inset",
  "inline",
  "block",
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
  "gap",
  "position",
  "width",
  "offset",
  "opacity",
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
  "loop",
]);

const THEMES: Theme[] = ["light", "dark"];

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
    ...checkVariants(contract),
    ...[...contract.tokens.values()].flatMap((token) => [
      ...checkReferences(contract, token),
      ...checkCycles(contract, token),
      ...checkUnit(token),
      ...checkShadow(contract, token),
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
      if (PART_AND_PROPERTY_WORDS.has(state)) {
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

/**
 * Variants are palettes of `color`: only `color` lists them, each holds the palette roles and may hold them under the pointer, in `hover`,
 * and a component takes them with `variants: true`, drawing only those roles from its `color` part, or a state's, and holding no colors of its own under a variant.
 */
function checkVariants(contract: Contract): string[] {
  const problems: string[] = [];
  const variants = contract.groups.get("color")?.attributes.variant ?? [];
  const roles: readonly string[] = VARIANT_ROLES;
  for (const variant of variants)
    for (const role of REQUIRED_VARIANT_ROLES)
      if (!contract.tokens.has(`color.${variant}.${role}`))
        problems.push(
          `color.${variant}: lacks ${role}; a variant holds ${REQUIRED_VARIANT_ROLES.join(", ")}`,
        );
  for (const token of contract.tokens.values()) {
    const [group, variant, part, role, ...deeper] = token.name.split(".");
    if (group !== "color" || !variant || !variants.includes(variant)) continue;
    // The roles themselves sit right under the variant, and the colors under the pointer in hover
    if (role === undefined) {
      if (!roles.includes(part ?? ""))
        problems.push(
          `${token.name}: a variant holds its palette roles, ${roles.join(", ")}, and in hover ${REQUIRED_VARIANT_ROLES.join(", ")} under the pointer`,
        );
      continue;
    }
    if (
      part !== "hover" ||
      deeper.length > 0 ||
      !REQUIRED_VARIANT_ROLES.includes(role as never)
    )
      problems.push(
        `${token.name}: a variant holds its palette roles and, in hover, ${REQUIRED_VARIANT_ROLES.join(", ")} under the pointer`,
      );
  }
  for (const group of contract.groups.values()) {
    if (group.name !== "color" && group.attributes.variant)
      problems.push(
        `${group.name}: lists variant values; only color lists variants, and a component takes them with variants: true`,
      );
    if (!group.variants) continue;
    if (group.layer === "global")
      problems.push(
        `${group.name}: a global group takes no variants; color holds them`,
      );
    for (const token of contract.tokens.values()) {
      if (token.group !== group.name) continue;
      const path = token.name.split(".").slice(1);
      const second = path[0] ?? "";
      // A state's colors, and an attribute value's, sit in a color part of their own: button.hover.color.background,
      // badge.success.color.background
      const [part, role, ...rest] =
        group.states.includes(second) || token.attribute?.value === second
          ? path.slice(1)
          : path;
      // A variant's subgroup holds settings and, where the component differs from the palette, its colors in the
      // palette roles it draws, each defaulting to the palette's: button.secondary.color.accent → color.secondary.accent,
      // and under a state to the palette's there: button.secondary.hover.color.accent → color.secondary.hover.accent
      if (variants.includes(second)) {
        const underState = group.states.includes(path[1] ?? "");
        const [own, ownRole, ...deeper] = path.slice(underState ? 2 : 1);
        const state = underState ? `${path[1]}.` : "";
        const fromPalette =
          own === "color" &&
          ownRole !== undefined &&
          deeper.length === 0 &&
          contract.tokens.has(`${group.name}.${state}color.${ownRole}`) &&
          referenceOf(token.value) === `color.${second}.${state}${ownRole}` &&
          token.dark === undefined;
        if (!fromPalette)
          problems.push(
            `${token.name}: a subgroup named after variant ${second} holds settings and the component's colors for the variant, at rest or under a state, each defaulting to the same role in color.${second}`,
          );
      } else if (
        token.type === "color" &&
        (part !== "color" || !role || rest.length > 0 || !roles.includes(role))
      )
        problems.push(
          `${token.name}: a component that takes variants draws its colors from its color part or a state's, in the palette roles ${roles.join(", ")}`,
        );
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

const isMeasure = (value: unknown) =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as { value?: unknown }).value === "number" &&
  typeof (value as { unit?: unknown }).unit === "string";

/** A shadow holds its geometry and takes its color from a color token, so a variant or an area that changes the color changes the shadow. */
function checkShadow(contract: Contract, token: Token): string[] {
  if (token.type !== "shadow") return [];
  const value = token.value as Record<string, unknown> | null;
  if (typeof value !== "object" || value === null)
    return [`${token.name}: a shadow is an object with its geometry and color`];
  const problems = SHADOW_GEOMETRY.filter((key) => !isMeasure(value[key])).map(
    (key) =>
      `${token.name}: the shadow's ${key} is a dimension, { value, unit }`,
  );
  if (value.inset !== undefined)
    problems.push(
      `${token.name}: the shadow is inset; components cast outer shadows`,
    );
  if (token.dark !== undefined)
    problems.push(
      `${token.name}: a shadow has no dark value; its color token has one`,
    );
  if (!referenceOf(value.color))
    problems.push(`${token.name}: the shadow's color references a color token`);
  else
    problems.push(
      ...checkReferences(contract, {
        ...token,
        type: "color",
        value: value.color,
        dark: undefined,
      }),
    );
  return problems;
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
