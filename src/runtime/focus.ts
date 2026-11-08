/** What a revealed region tries to focus, in the order of its content. */
const CONTROL =
  'input:not([type="hidden"]), select, textarea, button, a[href], [tabindex]:not([tabindex="-1"]), swell-select, swell-link, swell-chip, swell-radio';

/**
 * Focuses the first control among `host`'s children, its trigger left out, that takes the focus (a hidden or disabled one doesn't);
 * else `fallback`, for as long as it holds the focus.
 */
export function focusFirst(host: Element, fallback: HTMLElement): void {
  const controls = host.querySelectorAll<HTMLElement>(
    `:scope > :not([slot="trigger"]):is(${CONTROL}), :scope > :not([slot="trigger"]) :is(${CONTROL})`,
  );
  for (const control of controls) {
    control.focus();
    if (control.matches(":focus-within")) return;
  }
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
