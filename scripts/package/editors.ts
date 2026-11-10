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
  preact: ["preact", "CustomElements"],
  solid: ["solid-js", "CustomElementsSolidJs"],
};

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

/** The JSX types without the module augmentations the generator adds for every framework, which fail where a framework isn't installed; each framework's own file adds its own. */
export const withoutAugmentations = (declaration: string) =>
  declaration.slice(0, declaration.search(/^declare (module|global)\b/m));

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
  };
  generateJsxTypes(manifest, { ...types, fileName: "jsx.d.ts" });
  generateVuejsTypes(manifest, { ...types, fileName: "vue.d.ts" });
  generateSvelteTypes(manifest, { ...types, fileName: "svelte.d.ts" });
  const tidy = (file: string, change: (text: string) => string) => {
    const target = path.join(out(FRAMEWORKS), file);
    writeFileSync(target, change(readFileSync(target, "utf8")));
  };
  tidy("jsx.d.ts", (text) => withoutAugmentations(withoutDomImports(text)));
  tidy("vue.d.ts", withoutDomImports);
  tidy("svelte.d.ts", withoutDomImports);
  for (const [name, [module, elements]] of Object.entries(JSX_MODULES))
    writeFileSync(
      path.join(out(FRAMEWORKS), `${name}.d.ts`),
      `import type { ${elements} } from "./jsx.js";\n\ndeclare module "${module}" {\n  namespace JSX {\n    interface IntrinsicElements extends ${elements} {}\n  }\n}\n`,
    );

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
    packageJson: true,
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  writeEditorFiles(process.cwd());
