const isNativeSubmit = (element: Element) =>
  (element instanceof HTMLButtonElement && element.type === "submit") ||
  (element instanceof HTMLInputElement &&
    (element.type === "submit" || element.type === "image"));

const isSwellSubmit = (element: Element): element is HTMLElement =>
  element.localName === "swell-button" &&
  (element as HTMLElement & { type?: unknown }).type === "submit";

/**
 * Enter in a field submits its form through the form's first submit button, as a browser does for native buttons.
 * A native submit button is left to the browser; a `<swell-button>` is clicked, so a disabled one submits nothing.
 */
export function submitImplicitly(
  event: KeyboardEvent,
  control: HTMLInputElement,
): void {
  if (event.key !== "Enter" || event.defaultPrevented || event.isComposing)
    return;
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const form = control.form;
  if (!form) return;
  for (const element of form.elements) {
    if (isNativeSubmit(element)) return;
    if (isSwellSubmit(element)) {
      event.preventDefault();
      element.click();
      return;
    }
  }
}
