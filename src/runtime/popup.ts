/** The gap between a field and its popup, and the room the popup keeps from the window's edge, in px. */
const GAP = 12;
const EDGE = 8;
/** The tallest a popup grows before it scrolls, in px. */
const TALLEST = 320;

/**
 * Places a fixed popup under `anchor`, or above it when there is more room there, at least as wide as the anchor.
 * It lines up with the anchor's start edge in the direction of `host`, or with its end edge when it would leave the window there;
 * when both would, it moves into the window, `EDGE` from its sides as far as its width allows. Returns whether the popup went above.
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

/** Calls `update` while the page scrolls or the window resizes; returns the function that stops it. */
export function follow(update: () => void): () => void {
  addEventListener("scroll", update, { capture: true, passive: true });
  addEventListener("resize", update);
  return () => {
    removeEventListener("scroll", update, { capture: true });
    removeEventListener("resize", update);
  };
}
