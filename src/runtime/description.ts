/** The hint and the error of a field component, and how they describe its native control. */
export interface Description {
  hint: HTMLElement;
  error: HTMLElement;
}

const ERROR_ICON = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="6.25"/><path d="M8 4.75v3.5"/><path d="M8 11h.01"/></svg>`;

/** Creates the hint and error elements, with classes `<prefix>-hint` and `<prefix>-error`; the error has an icon. */
export function createDescription(prefix: string, id: string): Description {
  const hint = document.createElement("div");
  hint.className = `${prefix}-hint`;
  hint.id = `${id}-hint`;
  const error = document.createElement("div");
  error.className = `${prefix}-error`;
  error.id = `${id}-error`;
  error.innerHTML = ERROR_ICON;
  error.append(document.createElement("span"));
  return { hint, error };
}

/** Shows the field's `hint`, and its `error` while it is `invalid`, and points the control (a native input or a radio group) to them. */
export function describe(
  field: HTMLElement,
  control: HTMLElement,
  { hint, error }: Description,
): void {
  const invalid = field.hasAttribute("invalid");
  hint.textContent = field.getAttribute("hint") ?? "";
  hint.hidden = !hint.textContent;
  const message = field.getAttribute("error") ?? "";
  (error.lastElementChild as HTMLElement).textContent = message;
  error.hidden = !invalid || !message;
  if (invalid) control.setAttribute("aria-invalid", "true");
  else control.removeAttribute("aria-invalid");
  const ids = [hint.hidden ? "" : hint.id, error.hidden ? "" : error.id]
    .filter(Boolean)
    .join(" ");
  if (ids) control.setAttribute("aria-describedby", ids);
  else control.removeAttribute("aria-describedby");
}
