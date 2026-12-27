/** The room a popup keeps from the window's edge, in px. */
const EDGE = 8;

/** A length token as the popup inherits it, in px, or `fallback` when it holds none. */
// shortcut: reads px only, as TOKENS.md defines a dimension; resolve other units if hosts pass them.
function length(style: CSSStyleDeclaration, name: string, fallback: number) {
  const value = parseFloat(style.getPropertyValue(name));
  return Number.isFinite(value) ? value : fallback;
}

/**
 * Places a fixed popup under `anchor`, or above it when there is more room there, at least as wide as the anchor.
 * It lines up with the anchor's start edge in the direction of `host`, or with its end edge when it would leave the window there;
 * when both would, it moves into the window, `EDGE` from its sides as far as its width allows. It keeps `overlay.offset` from the anchor and grows to `overlay.height` at most. Returns whether the popup went above.
 */
export function place(
  anchor: Element,
  popup: HTMLElement,
  host: Element,
): boolean {
  const tokens = getComputedStyle(popup);
  const GAP = length(tokens, "--swell-overlay-offset", 12);
  const TALLEST = length(tokens, "--swell-overlay-height", 320);
  const field = anchor.getBoundingClientRect();
  const style = popup.style;
  const below = innerHeight - field.bottom - GAP - EDGE;
  const above = field.top - GAP - EDGE;
  const tall = Math.min(popup.scrollHeight, TALLEST);
  const down = below >= tall || below >= above;
  style.minWidth = `${field.width}px`;
  style.maxHeight = `${Math.max(0, Math.min(TALLEST, down ? below : above))}px`;
  const viewport = document.documentElement.clientWidth;
  // Measured at the window's start, so the room after the anchor doesn't narrow it.
  style.right = "auto";
  style.left = "0px";
  const width = popup.offsetWidth;
  const leaves = (left: number) => left < 0 || left + width > viewport;
  const rtl = getComputedStyle(host).direction === "rtl";
  let left = rtl ? field.right - width : field.left;
  if (leaves(left)) left = rtl ? field.left : field.right - width;
  if (leaves(left))
    left = Math.max(EDGE, Math.min(left, viewport - EDGE - width));
  style.left = `${left}px`;
  style.top = down ? `${field.bottom + GAP}px` : "auto";
  style.bottom = down ? "auto" : `${innerHeight - field.top + GAP}px`;
  return !down;
}

/**
 * Calls `update` while the page scrolls or the window resizes; returns the function that stops it.
 * A scroller in a shadow root, such as the body of a dialog, tells only that root, so the roots around `anchor` are listened to as well.
 */
export function follow(anchor: Element, update: () => void): () => void {
  const targets: EventTarget[] = [window];
  let node: Node | null = anchor;
  while (node) {
    if (node instanceof ShadowRoot) targets.push(node);
    node =
      (node instanceof Element ? node.assignedSlot : null) ??
      (node instanceof ShadowRoot ? node.host : node.parentNode);
  }
  for (const target of targets)
    target.addEventListener("scroll", update, { capture: true, passive: true });
  addEventListener("resize", update);
  return () => {
    for (const target of targets)
      target.removeEventListener("scroll", update, { capture: true });
    removeEventListener("resize", update);
  };
}
