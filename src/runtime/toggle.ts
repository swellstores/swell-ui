/**
 * Announces the changes of a host's `open` with a `toggle` event, once the script that changed it has run, with the state before and after.
 * The event neither bubbles nor cancels, as a native popover's; changes that end where they started fire nothing.
 * Returns the function to call on each change of `open`.
 */
export function announceToggle(host: HTMLElement & { open: boolean }) {
  let announced = false;
  let queued = false;
  return (): void => {
    if (queued) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      const open = host.open;
      if (open === announced) return;
      announced = open;
      host.dispatchEvent(
        new ToggleEvent("toggle", {
          oldState: open ? "closed" : "open",
          newState: open ? "open" : "closed",
        }),
      );
    });
  };
}
