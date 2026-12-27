/** The text that `host` shows in its default slot: its own and that of its elements outside a named slot, without the comments a framework leaves. */
export const slottedText = (host: Element): string =>
  [...host.childNodes]
    .filter((node) =>
      node instanceof Element ? !node.slot : node.nodeType === Node.TEXT_NODE,
    )
    .map((node) => node.textContent)
    .join("")
    .replace(/\s+/g, " ")
    .trim();

/** Writes `values` in place of their names in braces in a host's words, such as `Move {item}`. */
export const fill = (words: string, values: Record<string, string>): string =>
  words.replace(/\{(\w+)\}/g, (all, name: string) => values[name] ?? all);

/** The name a host gives `element` for screen readers: the text of the elements that its `aria-labelledby` names, or its `aria-label`. */
export function accessibleName(element: Element): string {
  const root = element.getRootNode() as Document | ShadowRoot;
  const ids = element.getAttribute("aria-labelledby")?.split(/\s+/) ?? [];
  const texts = ids.map((id) => root.getElementById(id)?.textContent.trim());
  return (
    texts.filter(Boolean).join(" ") ||
    (element.getAttribute("aria-label") ?? "")
  );
}
