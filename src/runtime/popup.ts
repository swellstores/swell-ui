/** The gap between a field and its popup, and the room the popup keeps from the window's edge, in px. */
const GAP = 12;
const EDGE = 8;
/** The tallest a popup grows before it scrolls, in px. */
const TALLEST = 320;

/**
 * Places a fixed popup under `anchor`, or above it when there is more room there, at least as wide as the anchor.
 * It lines up with the anchor's start edge in the direction of `host`. Returns whether the popup went above.
 */
export function place(
  anchor: Element,
  popup: HTMLElement,
  host: Element,
): boolean {
  const field = anchor.getBoundingClientRect();
  const style = popup.style;
  const below = innerHeight - field.bottom - GAP - EDGE;
  const above = field.top - GAP - EDGE;
  const tall = Math.min(popup.scrollHeight, TALLEST);
  const down = below >= tall || below >= above;
  style.minWidth = `${field.width}px`;
  style.maxHeight = `${Math.max(0, Math.min(TALLEST, down ? below : above))}px`;
  if (getComputedStyle(host).direction === "rtl") {
    style.left = "auto";
    style.right = `${document.documentElement.clientWidth - field.right}px`;
  } else {
    style.right = "auto";
    style.left = `${field.left}px`;
  }
  style.top = down ? `${field.bottom + GAP}px` : "auto";
  style.bottom = down ? "auto" : `${innerHeight - field.top + GAP}px`;
  return !down;
}

/** Calls `update` while the page scrolls or the window resizes; returns the function that stops it. */
export function follow(update: () => void): () => void {
  addEventListener("scroll", update, { capture: true, passive: true });
  addEventListener("resize", update);
  return () => {
    removeEventListener("scroll", update, { capture: true });
    removeEventListener("resize", update);
  };
}
