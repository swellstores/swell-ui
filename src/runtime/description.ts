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
  error.append(document.createElement("span"));
  return { hint, error };
}

/**
 * Shows the field's `hint`, and its `error` while it is `invalid`, and points the control (a native input or a radio group) to them.
 * The host's own hint content, `custom`, takes the place of the `hint` text.
 */
export function describe(
  field: HTMLElement,
  control: HTMLElement,
  { hint, error }: Description,
  custom?: HTMLElement,
): void {
  const invalid = field.hasAttribute("invalid");
  hint.textContent = custom ? "" : (field.getAttribute("hint") ?? "");
  hint.hidden = !hint.textContent;
  const message = field.getAttribute("error") ?? "";
  (error.lastElementChild as HTMLElement).textContent = message;
  error.hidden = !invalid || !message;
  if (invalid) control.setAttribute("aria-invalid", "true");
  else control.removeAttribute("aria-invalid");
  const ids = [
    custom?.id ?? (hint.hidden ? "" : hint.id),
    error.hidden ? "" : error.id,
  ]
    .filter(Boolean)
    .join(" ");
  if (ids) control.setAttribute("aria-describedby", ids);
  else control.removeAttribute("aria-describedby");
}

/** Names the field's native control with the field's `aria-label` while the field has no `label`. */
export function nameControl(field: HTMLElement, control: HTMLElement): void {
  const name = field.getAttribute("label")
    ? null
    : field.getAttribute("aria-label");
  if (name) control.setAttribute("aria-label", name);
  else control.removeAttribute("aria-label");
}
