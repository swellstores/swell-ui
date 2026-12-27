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
  cssParts?: Entry[];
  events?: Entry[];
  cssStates?: Entry[];
  members?: (Entry & { kind?: string; parameters?: { name: string }[] })[];
}

interface Manifest {
  modules: { path?: string; declarations?: Declaration[] }[];
}

const declarationOf = (manifest: Manifest, tag: string) =>
  manifest.modules
    .flatMap((module) => module.declarations ?? [])
    .find((declaration) => declaration.tagName === tag);

/** A table under a heading of `level`: `###` for the element, `####` for its list and option elements. */
const table = (level: string, title: string, head: string, rows: string[]) =>
  rows.length
    ? `${level} ${title}\n| ${head} | Description |\n|---|---|\n${rows.join("\n")}`
    : "";

const states = (level: string, declaration: Declaration) =>
  table(
    level,
    "CSS states",
    "State",
    (declaration.cssStates ?? []).map(
      (state) => `| \`:state(${state.name})\` | ${state.description ?? ""} |`,
    ),
  );

const entries = (
  level: string,
  title: string,
  head: string,
  list: Entry[] = [],
) =>
  table(
    level,
    title,
    head,
    list.map(
      (entry) =>
        `| \`${entry.name || "(default)"}\` | ${entry.description ?? ""} |`,
    ),
  );

/** The methods with a description; the others work as the browser's own, such as `focus()`. */
const methods = (declaration?: Declaration): Entry[] =>
  (declaration?.members ?? []).flatMap(
    ({ kind, name, description, parameters = [] }) =>
      kind === "method" && description
        ? [
            {
              name: `${name}(${parameters.map((each) => each.name).join(", ")})`,
              description: description.replace(/\s+/g, " "),
            },
          ]
        : [],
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
 * its methods, slots, parts, events and CSS states, the child elements declared in its folder, such as its list and options, and its tokens. A new component needs nothing written by hand.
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
          entries("####", "Attributes", "Attribute", child.attributes),
          entries("####", "Slots", "Slot", child.slots),
          states("####", child),
        ]
          .filter(Boolean)
          .join("\n\n")
      : "";
  };
  return [
    entries("###", "Methods", "Method", methods(element)),
    entries("###", "Slots", "Slot", element?.slots),
    entries("###", "CSS parts", "Part", element?.cssParts),
    entries("###", "Events", "Event", element?.events),
    element ? states("###", element) : "",
    ...manifest.modules
      .filter((module) =>
        new RegExp(`components/[^/]+/${folder}/`).test(module.path ?? ""),
      )
      .flatMap((module) => module.declarations ?? [])
      .flatMap(({ tagName }) =>
        tagName && tagName !== tag ? [child(tagName)] : [],
      ),
    tokensMarkdown(tokens),
  ]
    .filter(Boolean)
    .join("\n\n");
}
