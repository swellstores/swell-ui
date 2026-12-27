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
