import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";
import { chain, cssVar } from "./compile.ts";
import { loadContract, type Contract, type Token } from "./contract.ts";
import { tokenFilesOnDisk } from "./files.ts";
import { GENERATED_MODULE, generateRuntimeModule } from "./generate.ts";
import { validateContract } from "./validate.ts";

export interface SwellTokensOptions {
  /** The repository root; defaults to the current directory. */
  root?: string;
  /** Write `src/runtime/tokens.generated.ts` when it is stale; defaults to true. */
  generate?: boolean;
}

const COMPONENT_CSS = /src\/components\/[^/]+\/([^/]+)\/\1\.css$/;
const TOKEN_USE = /var\(\s*(--swell-[A-Za-z0-9-]+)\s*([,)])/g;

/** Loads and validates the contract; throws with every problem. */
export function validContract(root: string): Contract {
  const contract = loadContract(root);
  const problems = validateContract(contract, tokenFilesOnDisk(root));
  if (problems.length > 0)
    throw new Error(`The token contract has problems:\n${problems.join("\n")}`);
  return contract;
}

/** Writes the generated runtime module when its content changed. */
export function writeRuntimeModule(root: string, contract: Contract): boolean {
  const file = path.join(root, GENERATED_MODULE);
  const source = generateRuntimeModule(contract);
  let current = "";
  try {
    current = readFileSync(file, "utf8");
  } catch {
    // written below
  }
  if (current === source) return false;
  writeFileSync(file, source);
  return true;
}

const alias = (name: string) => cssVar(name).replace("--swell-", "--_swell-");

/** The token of `name` for attribute value `value`: `button.color.background` → `button.secondary.color.background`. */
const counterpart = (name: string, value: string) =>
  name.replace(/^([^.]+)\./, `$1.${value}.`);

function attributeRules(
  contract: Contract,
  token: Token,
  component: string,
): [string, string][] {
  if (token.attribute) return [];
  const group = contract.groups.get(token.group);
  if (!group) return [];
  const own = token.layer === "components" && token.group === component;
  const sizes = token.group === "control";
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

  for (const [use, css = "", end] of code.matchAll(TOKEN_USE)) {
    if (end === ",")
      throw new Error(`${file}: write tokens without a fallback: ${use}`);
    const name = byCss.get(css);
    if (!name) throw new Error(`${file}: unknown token ${css}`);
    used.add(name);
  }

  const shadow = /:host\b/.test(code);
  const tag = `swell-${component}`;
  const element = (attribute?: string) =>
    shadow
      ? attribute
        ? `:host([${attribute}])`
        : ":host"
      : attribute
        ? `${tag}[${attribute}]`
        : tag;

  const base: string[] = [];
  const byAttribute = new Map<string, string[]>();
  const aliased = new Set<string>();
  for (const name of used) {
    const token = contract.tokens.get(name) as Token;
    const rules = attributeRules(contract, token, component);
    if (token.layer === "global" && rules.length === 0) continue;
    aliased.add(name);
    base.push(`${alias(name)}: ${chain(contract, name)};`);
    for (const [attribute, target] of rules) {
      const list = byAttribute.get(attribute) ?? [];
      list.push(`${alias(name)}: ${chain(contract, target)};`);
      byAttribute.set(attribute, list);
    }
  }

  const rewritten = code.replace(TOKEN_USE, (use, css: string, end: string) => {
    const name = byCss.get(css) as string;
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

/** Vite plugin: validates the token contract, keeps the generated module fresh, rewrites component CSS. */
export function swellTokens(options: SwellTokensOptions = {}): Plugin {
  const root = options.root ?? process.cwd();
  const generate = options.generate ?? true;
  let contract: Contract | undefined;
  const current = () => (contract ??= validContract(root));
  const reload = () => {
    contract = validContract(root);
    if (generate) writeRuntimeModule(root, contract);
  };

  return {
    name: "swell-tokens",
    enforce: "pre",
    buildStart() {
      reload();
    },
    configureServer(server) {
      server.watcher.add(path.join(root, "tokens"));
      server.watcher.on("change", (file) => {
        if (
          !/tokens(\.dark)?\.json$|\/tokens\/[^/]+\.json$|resolver\.json$/.test(
            file,
          )
        )
          return;
        reload();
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
