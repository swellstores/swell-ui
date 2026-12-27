/**
 * The language in which an element writes its dates and numbers: of the nearest `lang`, across the shadow roots around the element,
 * or `undefined`, the browser's own, without one that `Intl` knows.
 */
export function languageOf(element: Element): string | undefined {
  let at: Element | undefined = element;
  while (at) {
    const named: HTMLElement | null = at.closest<HTMLElement>("[lang]");
    if (named) {
      try {
        return Intl.getCanonicalLocales(named.lang)[0];
      } catch {
        return undefined;
      }
    }
    const root = at.getRootNode();
    at = root instanceof ShadowRoot ? root.host : undefined;
  }
  return undefined;
}
