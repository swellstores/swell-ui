/** Test helpers: mounting markup and reading the computed value of a CSS expression. */

export function mount<T extends Element = HTMLElement>(html: string): T {
  const host = document.createElement("div");
  host.innerHTML = html;
  document.body.append(host);
  return host.firstElementChild as T;
}

/** The computed `property` of an element styled with `value`, such as `var(--swell-color-secondary-background)`. */
export function probe(value: string, property = "background-color"): string {
  const element = document.createElement("div");
  element.style.setProperty(property, value);
  document.body.append(element);
  const result = getComputedStyle(element).getPropertyValue(property);
  element.remove();
  return result;
}

/** Mounts a field and focuses it, so the next Tab starts from a known place whatever has the window's focus. */
export function tabFromField(): HTMLInputElement {
  const field = mount<HTMLInputElement>('<input aria-label="Start">');
  field.focus();
  return field;
}
