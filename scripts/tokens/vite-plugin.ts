import path from "node:path";
import type { Plugin } from "vite";
import { alias, cssVar } from "../../src/runtime/css.ts";
import { chain } from "./compile.ts";
import { loadContract, type Contract, type Token } from "./contract.ts";
import { tokenFilesOnDisk } from "./files.ts";
import { GENERATED_MODULE, isRuntimeModuleCurrent } from "./generate.ts";
import { validateContract } from "./validate.ts";

export interface SwellTokensOptions {
  /** The repository root; defaults to the current directory. */
  root?: string;
}

/** A component stylesheet: any stylesheet in a component's folder, the component's own `<name>.css` or a child element's, such as `radio-option.css`. */
const COMPONENT_CSS = /src\/components\/[^/]+\/([^/]+)\/[^/]+\.css$/;
const TOKEN_USE = /var\(\s*(--swell-[A-Za-z0-9-]+)\s*([,)])/g;
/** A mixed or relative color: the kit computes no color, every color is a token as it is. */
const MIXED_COLOR =
  /color-mix\(|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(\s*from\s/;
const COMMENT = /\/\*[\s\S]*?\*\//g;

/** Loads and validates the contract; throws with every problem. */
export function validContract(root: string): Contract {
  const contract = loadContract(root);
  const problems = validateContract(contract, tokenFilesOnDisk(root));
  if (problems.length > 0)
    throw new Error(`The token contract has problems:\n${problems.join("\n")}`);
  return contract;
}

/** The token of `name` for attribute value `value`: `button.height` → `button.large.height`. */
const counterpart = (name: string, value: string) =>
  name.replace(/^([^.]+)\./, `$1.${value}.`);

/** Whether a component reads `token` at its own size: a global token with a value per size, such as `control.height` or `field.padding`. */
function followsSize(contract: Contract, token: Token): boolean {
  if (token.layer !== "global") return false;
  const sizes = contract.groups.get(token.group)?.attributes.size ?? [];
  return sizes.some((value) =>
    contract.tokens.has(counterpart(token.name, value)),
  );
}

function attributeRules(
  contract: Contract,
  token: Token,
  component: string,
): [string, string][] {
  if (token.attribute) return [];
  const group = contract.groups.get(token.group);
  if (!group) return [];
  const own = token.layer === "components" && token.group === component;
  const sizes = followsSize(contract, token);
  if (!own && !sizes) return [];
  return Object.entries(group.attributes)
    .filter(([attribute]) => own || attribute === "size")
    .flatMap(([attribute, values]) =>
      values
        .filter((value) => contract.tokens.has(counterpart(token.name, value)))
        .map((value): [string, string] => [
          `${attribute}="${value}"`,
          counterpart(token.name, value),
        ]),
    );
}

/** Rewrites a component stylesheet: component tokens are read through aliases declared on the element. */
export function transformComponentCss(
  contract: Contract,
  code: string,
  file: string,
): string {
  const [, component = ""] = COMPONENT_CSS.exec(file) ?? [];
  const byCss = new Map(
    [...contract.tokens.keys()].map((name) => [cssVar(name), name]),
  );
  const used = new Set<string>();
  if (MIXED_COLOR.test(code.replace(COMMENT, "")))
    throw new Error(
      `${file}: a color-mix() or a relative color; colors come from tokens as they are, so mix none`,
    );

  for (const [use, css = "", end] of code.matchAll(TOKEN_USE)) {
    if (end === ",")
      throw new Error(`${file}: write tokens without a fallback: ${use}`);
    const name = byCss.get(css);
    if (!name) throw new Error(`${file}: unknown token ${css}`);
    used.add(name);
  }

  // A child element, such as an option, sits inside its component and takes its size: it reads the size aliases its component declares.
  const option = path.basename(file.replace(/\?.*$/, ""), ".css") !== component;
  const inherited = new Set<string>();
  const shadow = /:host\b/.test(code);
  const tag = `swell-${path.basename(file, ".css")}`;
  const element = (attribute?: string) =>
    shadow
      ? attribute
        ? `:host([${attribute}])`
        : ":host"
      : attribute
        ? `${tag}[${attribute}]`
        : tag;

  // A component token whose default is a global with a value per size, such as button.border.radius → border.radius,
  // and that has no values per size of its own, follows the element's size too: its fallback reads the global's alias, declared as if the stylesheet read the global
  const sized = (target: string): string => {
    if (!followsSize(contract, contract.tokens.get(target) as Token))
      return `var(${cssVar(target)})`;
    if (option) return `var(${alias(target)}, var(${cssVar(target)}))`;
    used.add(target);
    return `var(${alias(target)})`;
  };
  // A token with a value per size of its own, such as button.height, takes the size from those values
  const ownSizes = (token: Token) =>
    attributeRules(contract, token, component).some(([attribute]) =>
      attribute.startsWith("size="),
    );
  const chainOf = (name: string) => {
    const token = contract.tokens.get(name) as Token;
    return token.layer === "global" || ownSizes(token)
      ? chain(contract, name)
      : chain(contract, name, sized);
  };
  for (const name of [...used]) chainOf(name);

  const base: string[] = [];
  const byAttribute = new Map<string, string[]>();
  const aliased = new Set<string>();
  for (const name of used) {
    const token = contract.tokens.get(name) as Token;
    if (option && followsSize(contract, token)) {
      inherited.add(name);
      continue;
    }
    const rules = attributeRules(contract, token, component);
    if (token.layer === "global" && rules.length === 0) continue;
    aliased.add(name);
    base.push(`${alias(name)}: ${chainOf(name)};`);
    for (const [attribute, target] of rules) {
      const list = byAttribute.get(attribute) ?? [];
      list.push(`${alias(name)}: ${chainOf(target)};`);
      byAttribute.set(attribute, list);
    }
  }

  const rewritten = code.replace(TOKEN_USE, (use, css: string, end: string) => {
    const name = byCss.get(css) as string;
    if (inherited.has(name)) return `var(${alias(name)}, var(${css}))`;
    return aliased.has(name) ? `var(${alias(name)}${end}` : use;
  });
  if (aliased.size === 0) return rewritten;
  const rules = [
    `${element()} { ${base.join(" ")} }`,
    ...[...byAttribute].map(
      ([attribute, declarations]) =>
        `${element(attribute)} { ${declarations.join(" ")} }`,
    ),
  ];
  return `${rules.join("\n")}\n${rewritten}`;
}

const STALE = `${GENERATED_MODULE} is stale; run npm run tokens`;
const TOKEN_FILE =
  /tokens(\.dark)?\.json$|\/tokens\/[^/]+\.json$|resolver\.json$/;

/**
 * Vite plugin: validates the token contract and rewrites component CSS.
 * It never writes the generated module: a build stops when the module is stale, and the dev server warns.
 */
export function swellTokens(options: SwellTokensOptions = {}): Plugin {
  const root = options.root ?? process.cwd();
  let command: "build" | "serve" = "serve";
  let contract: Contract | undefined;
  const current = () => (contract ??= validContract(root));

  return {
    name: "swell-tokens",
    enforce: "pre",
    configResolved(config) {
      command = config.command;
    },
    buildStart() {
      contract = validContract(root);
      if (isRuntimeModuleCurrent(root, contract)) return;
      if (command === "build") throw new Error(STALE);
      this.warn(STALE);
    },
    configureServer(server) {
      server.watcher.add(path.join(root, "tokens"));
      server.watcher.on("change", (file) => {
        if (!TOKEN_FILE.test(file)) return;
        try {
          contract = validContract(root);
          if (!isRuntimeModuleCurrent(root, contract))
            server.config.logger.warn(STALE);
        } catch (error) {
          server.config.logger.error((error as Error).message);
          return;
        }
        server.ws.send({ type: "full-reload" });
      });
    },
    transform(code, id) {
      const file = path.relative(root, id.split("?")[0] ?? id);
      if (!COMPONENT_CSS.test(file)) return null;
      return { code: transformComponentCss(current(), code, file), map: null };
    },
  };
}
