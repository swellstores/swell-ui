import { tokensMarkdown } from "./tokens.ts";

interface Entry {
  name: string;
  description?: string;
}

interface Declaration {
  tagName?: string;
  description?: string;
  attributes?: Entry[];
  slots?: Entry[];
  cssStates?: Entry[];
}

interface Manifest {
  modules: { declarations?: Declaration[] }[];
}

const declarationOf = (manifest: Manifest, tag: string) =>
  manifest.modules
    .flatMap((module) => module.declarations ?? [])
    .find((declaration) => declaration.tagName === tag);

const table = (title: string, head: string, rows: string[]) =>
  rows.length
    ? `#### ${title}\n| ${head} | Description |\n|---|---|\n${rows.join("\n")}`
    : "";

const states = (declaration: Declaration) =>
  table(
    "CSS states",
    "State",
    (declaration.cssStates ?? []).map(
      (state) => `| \`:state(${state.name})\` | ${state.description ?? ""} |`,
    ),
  );

const entries = (title: string, head: string, list: Entry[] = []) =>
  table(
    title,
    head,
    list.map(
      (entry) =>
        `| \`${entry.name || "(default)"}\` | ${entry.description ?? ""} |`,
    ),
  );

/** Every component's token file, by path. */
export const TOKEN_FILES = import.meta.glob<object>(
  "../components/*/*/tokens.json",
  { eager: true, import: "default" },
);

/** The description at the top of a component's Docs page: the element's own, from the manifest. */
export function componentDescription(tag: string, manifest: Manifest): string {
  return declarationOf(manifest, tag)?.description ?? "";
}

/**
 * The reference under a component's attributes on its Docs page, drawn from the manifest and the token files:
 * its CSS states, its list and option elements when it has them, and its tokens. A new component needs nothing written by hand.
 */
export function componentReference(
  tag: string,
  manifest: Manifest,
  tokenFiles: Record<string, object>,
): string {
  const element = declarationOf(manifest, tag);
  const folder = tag.replace(/^swell-/, "");
  const tokens = Object.entries(tokenFiles).find(([path]) =>
    path.endsWith(`/${folder}/tokens.json`),
  )?.[1];
  const child = (name: string) => {
    const child = declarationOf(manifest, name);
    return child
      ? [
          `### \`<${name}>\``,
          child.description ?? "",
          entries("Attributes", "Attribute", child.attributes),
          entries("Slots", "Slot", child.slots),
          states(child),
        ]
          .filter(Boolean)
          .join("\n\n")
      : "";
  };
  return [
    element ? states(element) : "",
    child(`${tag}-list`),
    child(`${tag}-option`),
    tokensMarkdown(tokens),
  ]
    .filter(Boolean)
    .join("\n\n");
}
