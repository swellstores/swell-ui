/** Defines a custom element once; a second copy of the kit on the page reuses the first one's element. */
export function defineElement(
  tag: `swell-${string}`,
  element: CustomElementConstructor,
): void {
  if (!customElements.get(tag)) customElements.define(tag, element);
}

/** Re-applies a property that was set on the element before its class was defined. */
export function upgradeProperty(element: HTMLElement, name: string): void {
  if (!Object.hasOwn(element, name)) return;
  const record = element as unknown as Record<string, unknown>;
  const value = record[name];
  delete record[name];
  record[name] = value;
}
