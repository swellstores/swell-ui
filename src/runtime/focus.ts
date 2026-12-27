/** What a revealed region tries to focus, in the order of its content. */
const CONTROL =
  'input:not([type="hidden"]), select, textarea, button, a[href], [tabindex]:not([tabindex="-1"]), swell-select, swell-link, swell-chip, swell-radio';

/** Focuses the first of `controls` among `host`'s children, its trigger left out, that takes the focus (a hidden or disabled one doesn't); returns whether one did. */
export function focusAmong(
  host: Element,
  controls: string,
  options?: FocusOptions,
): boolean {
  for (const control of host.querySelectorAll<HTMLElement>(
    `:scope > :not([slot="trigger"]):is(${controls}), :scope > :not([slot="trigger"]) :is(${controls})`,
  )) {
    control.focus(options);
    if (control.matches(":focus-within")) return true;
  }
  return false;
}

/** Focuses the first control among `host`'s children, else `fallback`, for as long as it holds the focus. */
export function focusFirst(host: Element, fallback: HTMLElement): void {
  if (focusAmong(host, CONTROL)) return;
  // A fallback with a tabindex of its own, such as a popover's panel, keeps it.
  if (!fallback.hasAttribute("tabindex")) {
    fallback.tabIndex = -1;
    fallback.addEventListener(
      "blur",
      () => fallback.removeAttribute("tabindex"),
      { once: true },
    );
  }
  fallback.focus();
}

/** The element with the focus, inside the shadow roots that hold it. */
export function focused(): Element | null {
  let active = document.activeElement;
  while (active?.shadowRoot?.activeElement)
    active = active.shadowRoot.activeElement;
  return active;
}
