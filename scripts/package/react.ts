import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

interface Declaration {
  name: string;
  tagName?: string;
  attributes?: { name: string; fieldName?: string; type?: { text: string } }[];
  members?: {
    kind: string;
    name: string;
    privacy?: string;
    static?: boolean;
    readonly?: boolean;
  }[];
  events?: { name: string; type?: { text: string } }[];
}
interface Manifest {
  modules: { path: string; declarations?: Declaration[] }[];
}

/** `toggle` → `onToggle`, `value-change` → `onValueChange`. */
export const handlerName = (event: string) =>
  `on${event.replace(/(^|-)(\w)/g, (_, _dash: string, letter: string) => letter.toUpperCase())}`;

/** The properties a wrapper sets on its element: the public fields a script can write. */
const properties = (declaration: Declaration) =>
  (declaration.members ?? [])
    .filter(
      (member) =>
        member.kind === "field" &&
        !member.static &&
        !member.readonly &&
        !member.name.startsWith("#") &&
        member.privacy !== "private" &&
        member.privacy !== "protected",
    )
    .map((member) => member.name);

/** The JavaScript and the declaration of one module's wrappers, from its elements in the manifest: each wrapper's element loads eagerly, from `dist/elements/`. */
export function wrappers(
  module: string,
  elements: { declaration: Declaration; path: string }[],
) {
  const entry = module === "core" ? "index" : module;
  const js = [
    `import "../${entry}.js";`,
    ...elements.map(
      ({ path: file }) =>
        `import "../elements/${path.basename(file, ".ts")}.js";`,
    ),
    `import { createComponent } from "./create.js";`,
    "",
    ...elements.map(
      ({ declaration }) =>
        `export const ${declaration.name} = createComponent(${JSON.stringify(declaration.tagName)}, ${JSON.stringify(
          Object.fromEntries(
            (declaration.events ?? []).map((event) => [
              handlerName(event.name),
              event.name,
            ]),
          ),
        )}, ${JSON.stringify(properties(declaration))});`,
    ),
    "",
  ].join("\n");
  const dts = [
    `import type { ForwardRefExoticComponent, HTMLAttributes, ReactNode, RefAttributes } from "react";`,
    ...elements.map(
      ({ declaration, path: file }) =>
        `import type { ${declaration.name} as ${declaration.name}Element } from "../types/${file.replace(/^src\//, "").replace(/\.ts$/, ".js")}";`,
    ),
    "",
    ...elements.flatMap(({ declaration }) => {
      const handlers = (declaration.events ?? []).map(
        (event) =>
          `  ${handlerName(event.name)}?: (event: ${event.type?.text ?? "Event"} & { currentTarget: ${declaration.name}Element }) => void;`,
      );
      const own = properties(declaration);
      const attributes = (declaration.attributes ?? [])
        .filter((attribute) => !own.includes(attribute.name))
        .map(
          (attribute) =>
            `  ${JSON.stringify(attribute.name)}?: ${attribute.type?.text ?? "string"};`,
        );
      const omitted = [
        ...(declaration.events ?? []).map((event) => handlerName(event.name)),
        ...own,
      ];
      return [
        `export declare const ${declaration.name}: ForwardRefExoticComponent<`,
        `  Omit<HTMLAttributes<${declaration.name}Element>, ${omitted.length > 0 ? omitted.map((name) => JSON.stringify(name)).join(" | ") : "never"}> &`,
        own.length > 0
          ? `    Partial<Pick<${declaration.name}Element, ${own.map((name) => JSON.stringify(name)).join(" | ")}>> & {`
          : "    {",
        ...attributes.map((line) => `  ${line}`),
        ...handlers.map((line) => `  ${line}`),
        `      children?: ReactNode;`,
        `    } & RefAttributes<${declaration.name}Element>`,
        `>;`,
        "",
      ];
    }),
  ].join("\n");
  return { entry, js, dts };
}

/** Writes `dist/react/<entry>.js` and `.d.ts` for each module of the manifest. */
export function writeWrappers(root: string) {
  const manifest = JSON.parse(
    readFileSync(path.join(root, "custom-elements.json"), "utf8"),
  ) as Manifest;
  const byModule = new Map<
    string,
    { declaration: Declaration; path: string }[]
  >();
  for (const module of manifest.modules) {
    const [, name] = /^src\/components\/([^/]+)\//.exec(module.path) ?? [];
    if (!name) continue;
    for (const declaration of module.declarations ?? [])
      if (declaration.tagName)
        byModule.set(name, [
          ...(byModule.get(name) ?? []),
          { declaration, path: module.path },
        ]);
  }
  const out = path.join(root, "dist/react");
  mkdirSync(out, { recursive: true });
  for (const [module, elements] of byModule) {
    const { entry, js, dts } = wrappers(module, elements);
    writeFileSync(path.join(out, `${entry}.js`), js);
    writeFileSync(path.join(out, `${entry}.d.ts`), dts);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  writeWrappers(process.cwd());
