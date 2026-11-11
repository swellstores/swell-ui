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

interface Element {
  declaration: Declaration;
  path: string;
}

/** `dist/react/<name>.js` and its declaration for one element: the wrapper imports only its element, eagerly, from `dist/elements/`. */
export function wrapper({ declaration, path: file }: Element) {
  const name = path.basename(file, ".ts");
  const js = [
    `import "../elements/${name}.js";`,
    `import { createComponent } from "./create.js";`,
    "",
    `export const ${declaration.name} = createComponent(${JSON.stringify(declaration.tagName)}, ${JSON.stringify(
      Object.fromEntries(
        (declaration.events ?? []).map((event) => [
          handlerName(event.name),
          event.name,
        ]),
      ),
    )}, ${JSON.stringify(properties(declaration))});`,
    "",
  ].join("\n");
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
  const dts = [
    `import type { ForwardRefExoticComponent, HTMLAttributes, ReactNode, RefAttributes } from "react";`,
    `import type { ${declaration.name} as ${declaration.name}Element } from "../types/${file.replace(/^src\//, "").replace(/\.ts$/, ".js")}";`,
    "",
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
  ].join("\n");
  return { name, js, dts };
}

/** `dist/react/index.js`, the package's `react` entry, and its declaration: they re-export every wrapper, so a bundler keeps only the wrappers a host imports. */
export function barrel(elements: Element[]) {
  const js = [
    ...elements.map(
      ({ declaration, path: file }) =>
        `export { ${declaration.name} } from "./${path.basename(file, ".ts")}.js";`,
    ),
    "",
  ].join("\n");
  return { js, dts: js };
}

/** Writes `dist/react/<name>.js` and `.d.ts` for each element of the manifest, and the barrel `dist/react/index.js` with its declaration. */
export function writeWrappers(root: string) {
  const manifest = JSON.parse(
    readFileSync(path.join(root, "custom-elements.json"), "utf8"),
  ) as Manifest;
  const elements = manifest.modules.flatMap((module) =>
    module.path.startsWith("src/components/")
      ? (module.declarations ?? [])
          .filter((declaration) => declaration.tagName)
          .map((declaration) => ({ declaration, path: module.path }))
      : [],
  );
  const out = path.join(root, "dist/react");
  mkdirSync(out, { recursive: true });
  for (const element of elements) {
    const { name, js, dts } = wrapper(element);
    writeFileSync(path.join(out, `${name}.js`), js);
    writeFileSync(path.join(out, `${name}.d.ts`), dts);
  }
  const { js, dts } = barrel(elements);
  writeFileSync(path.join(out, "index.js"), js);
  writeFileSync(path.join(out, "index.d.ts"), dts);
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  writeWrappers(process.cwd());
