import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generateJsxTypes } from "@wc-toolkit/jsx-types";
import { generateSvelteTypes } from "@wc-toolkit/svelte-types";
import { generateVuejsTypes } from "@wc-toolkit/vuejs-types";
import { generateJetBrainsWebTypes } from "custom-element-jet-brains-integration";
import { generateVsCodeCustomElementData } from "custom-element-vs-code-integration";
import { cssVar } from "../../src/runtime/css.ts";
import { loadContract } from "../tokens/contract.ts";

const FRAMEWORKS = "dist/frameworks";
const EDITORS = "dist/editors";

/** A component's class, as its declaration in `dist/types` exports it, seen from `dist/frameworks`. */
const componentTypePath = (_name: string, _tag?: string, modulePath = "") =>
  modulePath.replace(/^\/?src\//, "../types/").replace(/\.ts$/, ".js");

/** JSX frameworks that read `IntrinsicElements` from a namespace of their own module, with the type of their elements. */
const JSX_MODULES = {
  // Solid's JSX namespace merges through its JSX runtime, not through "solid-js".
  solid: ["solid-js/jsx-runtime", "CustomElementsSolidJs"],
};

/** Preact's types are also the global `preact` (`export as namespace preact`), so its elements merge there: a module augmentation resolves `preact` from the kit's own folder when a host links the kit by path, and misses the host's copy. */
export const PREACT_TYPES = `import type { CustomElements } from "./jsx.js";

declare global {
  namespace preact {
    namespace JSX {
      interface IntrinsicElements extends CustomElements {}
    }
  }
}
`;

/** DOM types the generators import from a component's module, where they don't live. */
const DOM_TYPES = new Set(["ToggleEvent"]);

/** Drops DOM types from a declaration's type imports. */
export function withoutDomImports(declaration: string): string {
  return declaration.replace(
    /import type \{([^}]*)\} from "([^"]+)";\n/g,
    (statement, names: string, from: string) => {
      const kept = names
        .split(",")
        .map((name) => name.trim())
        .filter((name) => name && !DOM_TYPES.has(name));
      return kept.length > 0
        ? `import type { ${kept.join(", ")} } from "${from}";\n`
        : "";
    },
  );
}

/** Drops a prop a type declares twice, as an attribute and then as a property, keeping the attribute's type and its comment, and the bogus `undefined` prop. */
export function withoutRepeatedProps(declaration: string): string {
  const lines = declaration.split("\n");
  const kept: string[] = [];
  // The JSX generator also writes a property without an attribute under the key "undefined".
  const fresh = () => new Set(["undefined"]);
  let seen = fresh();
  for (const line of lines) {
    if (/^export type \w+ = \{$/.test(line)) seen = fresh();
    const [, key] = /^\s+("[^"]+"|[\w$]+)\?:/.exec(line) ?? [];
    if (key && seen.has(key)) {
      if (/^\s*\/\*\*.*\*\/$/.test(kept.at(-1) ?? "")) kept.pop();
      continue;
    }
    if (key) seen.add(key);
    kept.push(line);
  }
  return kept.join("\n");
}

/** Svelte reads `svelteHTML` from the global scope, which a declaration with exports leaves unless it says `declare global`. */
export const inGlobalScope = (declaration: string) =>
  declaration.replace(
    /^declare namespace svelteHTML \{\n([\s\S]*?)^\}/m,
    (_, body: string) =>
      `declare global {\n  namespace svelteHTML {\n${body.replace(/^/gm, "  ").trimEnd()}\n  }\n}`,
  );

interface Manifest {
  modules: {
    path: string;
    declarations?: {
      name: string;
      attributes?: {
        name: string;
        fieldName?: string;
        type?: { text: string };
      }[];
      members?: { kind: string; name: string; type?: { text: string } }[];
    }[];
  }[];
}

/**
 * The manifest with each property of a type that its component's module declares, such as `TableRow[]`, typed by the component's class.
 * The generators copy a type's text and don't import what it names.
 */
export function withReachableTypes<T extends Manifest>(manifest: T): T {
  const result = structuredClone(manifest);
  for (const { path: file, declarations = [] } of result.modules)
    for (const { name, members = [] } of declarations)
      for (const member of members)
        if (member.kind === "field" && /\b[A-Z]/.test(member.type?.text ?? ""))
          member.type = {
            text: `import("${componentTypePath(name, undefined, file)}").${name}["${member.name}"]`,
          };
  return result;
}

/** The manifest with each attribute whose property takes more than its text, such as a function, tied to that property, so the generators declare the property's type. */
export function withPropertyTypes<T extends Manifest>(manifest: T): T {
  const result = structuredClone(manifest);
  for (const { declarations = [] } of result.modules)
    for (const { attributes = [], members = [] } of declarations)
      for (const attribute of attributes) {
        const field = members.find(
          ({ kind, name }) => kind === "field" && name === attribute.name,
        );
        if (attribute.type?.text !== "string" || !field?.type) continue;
        if (field.type.text === "string") continue;
        attribute.fieldName = attribute.name;
        attribute.type = field.type;
      }
  return result;
}

/** The JSX types without the module augmentations the generator adds for every framework, which fail where a framework isn't installed; each framework's own file adds its own. */
export function withoutAugmentations(declaration: string): string {
  const start = declaration.search(/^declare (module|global)\b/m);
  return start < 0 ? declaration : declaration.slice(0, start);
}

/** The `--swell-*` variables with their descriptions, for completion in CSS. */
export function tokenProperties(root: string) {
  return [...loadContract(root).tokens.values()].map((token) => ({
    name: cssVar(token.name),
    description: token.description,
  }));
}

export function writeEditorFiles(root: string) {
  // Each generator declares the manifest's schema as its own type; the file is the analyzer's.
  const manifest = JSON.parse(
    readFileSync(path.join(root, "custom-elements.json"), "utf8"),
  ) as Parameters<typeof generateJsxTypes>[0] &
    Parameters<typeof generateVsCodeCustomElementData>[0] &
    Parameters<typeof generateJetBrainsWebTypes>[0];
  const out = (dir: string) => path.join(root, dir);
  mkdirSync(out(FRAMEWORKS), { recursive: true });
  mkdirSync(out(EDITORS), { recursive: true });

  const types = {
    outdir: out(FRAMEWORKS),
    componentTypePath,
    stronglyTypedEvents: true,
    useCemTypes: true,
  };
  const typed = withPropertyTypes(withReachableTypes(manifest));
  generateJsxTypes(typed, { ...types, fileName: "jsx.d.ts" });
  generateVuejsTypes(typed, { ...types, fileName: "vue.d.ts" });
  // Without a component's class, the Svelte generator types each attribute from the manifest.
  generateSvelteTypes(typed, {
    outdir: out(FRAMEWORKS),
    fileName: "svelte.d.ts",
  });
  const tidy = (file: string, change: (text: string) => string) => {
    const target = path.join(out(FRAMEWORKS), file);
    writeFileSync(target, change(readFileSync(target, "utf8")));
  };
  tidy("jsx.d.ts", (text) =>
    withoutRepeatedProps(withoutAugmentations(withoutDomImports(text))),
  );
  tidy("vue.d.ts", withoutDomImports);
  tidy("svelte.d.ts", (text) =>
    inGlobalScope(withoutRepeatedProps(withoutDomImports(text))),
  );
  for (const [name, [module, elements]] of Object.entries(JSX_MODULES))
    writeFileSync(
      path.join(out(FRAMEWORKS), `${name}.d.ts`),
      `import type { ${elements} } from "./jsx.js";\n\ndeclare module "${module}" {\n  namespace JSX {\n    interface IntrinsicElements extends ${elements} {}\n  }\n}\n`,
    );
  writeFileSync(path.join(out(FRAMEWORKS), "preact.d.ts"), PREACT_TYPES);

  generateVsCodeCustomElementData(manifest, {
    outdir: out(EDITORS),
    htmlFileName: "vscode.html-custom-data.json",
    cssFileName: "vscode.css-custom-data.json",
  });
  const css = path.join(out(EDITORS), "vscode.css-custom-data.json");
  const data = JSON.parse(readFileSync(css, "utf8")) as {
    properties?: unknown[];
  };
  data.properties = [...(data.properties ?? []), ...tokenProperties(root)];
  writeFileSync(css, `${JSON.stringify(data, null, 2)}\n`);

  generateJetBrainsWebTypes(manifest, {
    outdir: out(EDITORS),
    webTypesFileName: "web-types.json",
    packageJson: false,
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  writeEditorFiles(process.cwd());
