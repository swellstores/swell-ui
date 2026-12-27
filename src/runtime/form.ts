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
 * In a control with a `picker`, Enter on the browser's own button opens it, and only the browser knows that the focus is there:
 * it gets a native submit button to press, or not, until the key comes up.
 */
export function submitImplicitly(
  event: KeyboardEvent,
  control: HTMLInputElement,
  picker = false,
): void {
  if (event.key !== "Enter" || event.defaultPrevented || event.isComposing)
    return;
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const form = control.form;
  if (!form) return;
  for (const element of form.elements) {
    if (isNativeSubmit(element)) return;
    if (isSwellSubmit(element)) {
      if (picker) lendSubmit(control, element);
      else {
        event.preventDefault();
        element.click();
      }
      return;
    }
  }
}

function lendSubmit(control: HTMLInputElement, target: HTMLElement) {
  const button = document.createElement("button");
  button.hidden = true;
  button.addEventListener("click", (event) => {
    event.preventDefault();
    target.click();
  });
  control.after(button);
  for (const type of ["keyup", "blur"])
    control.addEventListener(type, () => button.remove(), { once: true });
}

/**
 * Calls `listener` after the control's form was reset; returns the function that stops it.
 * A field in light DOM isn't form-associated itself, and the browser resets the native control without telling it, once the event is over.
 */
export function onFormReset(
  control: HTMLInputElement,
  listener: () => void,
): () => void {
  const root = control.getRootNode();
  const onReset = (event: Event) => {
    if (event.target === control.form) setTimeout(listener);
  };
  root.addEventListener("reset", onReset, true);
  return () => root.removeEventListener("reset", onReset, true);
}
