/** The kit's open modal dialogs, from the lowest to the top one. Everything outside the top one is inert. */
const open: HTMLDialogElement[] = [];
const listeners = new Set<() => void>();

/** The styles that the lock of the page replaced, to put back. */
let unlock: (() => void) | undefined;

/** Stops the page's own scrolling, and keeps the room of its scrollbar so nothing moves. */
function lock(): () => void {
  const root = document.documentElement;
  // The window takes its overflow from the body while the root has none of its own.
  const scroller =
    getComputedStyle(root).overflowY === "visible" ? document.body : root;
  const { overflow } = scroller.style;
  const { scrollbarGutter } = root.style;
  if (innerWidth > root.clientWidth) root.style.scrollbarGutter = "stable";
  scroller.style.overflow = "hidden";
  return () => {
    scroller.style.overflow = overflow;
    root.style.scrollbarGutter = scrollbarGutter;
  };
}

/** Tells that `dialog` opened, above the others, or closed. While one is open, the page behind doesn't scroll. */
export function trackModal(dialog: HTMLDialogElement, isOpen: boolean): void {
  const index = open.indexOf(dialog);
  if (index >= 0) open.splice(index, 1);
  if (isOpen) open.push(dialog);
  if (open.length > 0) unlock ??= lock();
  else {
    unlock?.();
    unlock = undefined;
  }
  for (const listener of [...listeners]) listener();
}

export const topModal = (): HTMLDialogElement | undefined => open.at(-1);

/** Calls `listener` after a modal dialog opened or closed; returns the function that stops it. */
export function onModals(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
