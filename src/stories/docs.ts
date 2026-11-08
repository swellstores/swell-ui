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

/**
 * The description of a component's Docs page, drawn from the manifest and the token files: the element,
 * its CSS states, its list and option elements when it has them, and its tokens. A new component needs nothing written by hand.
 */
export function componentDocs(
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
    element?.description ?? "",
    element ? states(element) : "",
    child(`${tag}-list`),
    child(`${tag}-option`),
    tokensMarkdown(tokens),
  ]
    .filter(Boolean)
    .join("\n\n");
}
