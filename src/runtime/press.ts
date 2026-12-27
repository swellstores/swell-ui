/** Runs `act`, which opens or adds something, once the click has reached every listener, so one on the page, such as a framework's, can still cancel it; the second click of a double click runs nothing. */
export function afterClick(event: MouseEvent, act: () => void): void {
  if (event.detail > 1) return;
  setTimeout(() => {
    if (!event.defaultPrevented) act();
  });
}
