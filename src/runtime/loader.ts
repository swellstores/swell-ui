/** Where the kit's elements are searched for and observed: a document, a shadow root, or an element in either. */
export type Root = Document | ShadowRoot | Element;

export interface Loader {
  /**
   * With a root, loads the chunk of every undefined kit element in it and of each one added to it later; with tag names, loads those tags.
   * Resolves when they are defined, and rejects when a chunk can't load.
   */
  load: (target: Root | readonly string[]) => Promise<void>;
  /** Resolves when `tags` are defined; without them, the kit's tags undefined in the document now. */
  ready: (tags?: readonly string[]) => Promise<void>;
}

/** The kit's element that shows its content before it is defined: an area renders nothing of its own. */
const SHOWN = ["swell-ui"];

/**
 * The loader of the kit's elements: each tag's chunk loads the first time the tag appears.
 * With `refresh`, the loader is the page's: when a chunk fails, such as one a later deploy removed, it reads a fresh module map once
 * and loads the tag from it, and it reports in the console a chunk that still fails.
 */
export function createLoader(
  elements: Record<string, () => Promise<unknown>>,
  refresh?: () => Promise<Pick<Loader, "load">>,
): Loader {
  const chunks = new Map(Object.entries(elements));
  const pending = new Map<string, Promise<void>>();
  let fresh: Promise<Pick<Loader, "load">> | undefined;

  const hidden = new CSSStyleSheet();
  const tags = [...chunks.keys()].filter((name) => !SHOWN.includes(name));
  if (tags.length > 0)
    hidden.replaceSync(
      `:is(${tags.join(", ")}):not(:defined) { visibility: hidden; }`,
    );

  const observer = new MutationObserver((records) => {
    for (const record of records)
      for (const node of record.addedNodes)
        if (node instanceof Element) void found(node).catch(() => {});
  });

  function define(name: string): Promise<void> {
    let promise = pending.get(name);
    if (promise) return promise;
    const chunk = chunks.get(name);
    if (!chunk)
      return Promise.reject(new Error(`Swell UI has no element <${name}>.`));
    promise = chunk()
      .then(
        () => {},
        (error: unknown) => {
          if (!refresh) throw error;
          fresh ??= refresh();
          return fresh.then((loader) => loader.load([name]));
        },
      )
      .catch((error: unknown) => {
        if (refresh) console.error(`Swell UI couldn't load <${name}>.`, error);
        throw error;
      });
    pending.set(name, promise);
    return promise;
  }

  /** The kit's tags undefined in `root`, `root` itself included. */
  function undefinedTags(root: Root): string[] {
    const elements = [
      ...(root instanceof Element ? [root] : []),
      ...root.querySelectorAll(":not(:defined)"),
    ];
    return [
      ...new Set(
        elements
          .map((element) => element.localName)
          .filter((name) => chunks.has(name) && !customElements.get(name)),
      ),
    ];
  }

  const all = (promises: Promise<unknown>[]) =>
    Promise.all(promises).then(() => {});

  const found = (root: Root) => all(undefinedTags(root).map(define));

  return {
    load(target) {
      if (Array.isArray(target)) return all(target.map(define));
      const root = target as Root;
      if (
        !(root instanceof Element) &&
        !root.adoptedStyleSheets.includes(hidden)
      )
        root.adoptedStyleSheets.push(hidden);
      observer.observe(root, { childList: true, subtree: true });
      return found(root);
    },
    ready(names) {
      return all(
        (names ?? undefinedTags(document)).map(
          (name) => pending.get(name) ?? customElements.whenDefined(name),
        ),
      );
    },
  };
}
