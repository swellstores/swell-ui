/** The hint and the error of a field component, and how they describe its native control. */
export interface Description {
  hint: HTMLElement;
  error: HTMLElement;
}

/** Creates the hint and error elements, with classes `<prefix>-hint` and `<prefix>-error`. */
export function createDescription(prefix: string, id: string): Description {
  const hint = document.createElement("div");
  hint.className = `${prefix}-hint`;
  hint.id = `${id}-hint`;
  const error = document.createElement("div");
  error.className = `${prefix}-error`;
  error.id = `${id}-error`;
  return { hint, error };
}

/** Shows the field's `hint`, and its `error` while it is `invalid`, and points the control to them. */
export function describe(
  field: HTMLElement,
  control: HTMLInputElement,
  { hint, error }: Description,
): void {
  const invalid = field.hasAttribute("invalid");
  hint.textContent = field.getAttribute("hint") ?? "";
  hint.hidden = !hint.textContent;
  error.textContent = field.getAttribute("error") ?? "";
  error.hidden = !invalid || !error.textContent;
  if (invalid) control.setAttribute("aria-invalid", "true");
  else control.removeAttribute("aria-invalid");
  const ids = [hint.hidden ? "" : hint.id, error.hidden ? "" : error.id]
    .filter(Boolean)
    .join(" ");
  if (ids) control.setAttribute("aria-describedby", ids);
  else control.removeAttribute("aria-describedby");
}
