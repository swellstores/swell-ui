import { cdp, server } from "vitest/browser";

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

/** WebKit snaps border widths to device pixels even under `zoom`, so a fractional width reads as a whole one there. */
export const snapsBorders =
  /AppleWebKit/.test(navigator.userAgent) &&
  !/Chrome|Firefox/.test(navigator.userAgent);

/** Mounts markup at `zoom: 2`, where a 1.5px border keeps its width instead of snapping to 1px at a device pixel ratio of 1. */
export function mountZoomed<T extends Element = HTMLElement>(html: string): T {
  return mount<HTMLElement>(`<div style="zoom: 2">${html}</div>`)
    .firstElementChild as T;
}

/** Whether the browser can emulate forced colors here: Chromium, through its DevTools protocol. */
export const emulatesForcedColors = server.browser === "chromium";

/** Runs `check` with forced colors emulated, then turns them off again. */
export async function inForcedColors(
  check: () => void | Promise<void>,
): Promise<void> {
  const session = cdp();
  await session.send("Emulation.setEmulatedMedia", {
    features: [{ name: "forced-colors", value: "active" }],
  });
  try {
    await check();
  } finally {
    await session.send("Emulation.setEmulatedMedia", { features: [] });
  }
}

/** The `toggle` events `el` fires from now on, as `old→new`; one that isn't a `ToggleEvent`, or that bubbles or cancels, shows as `not a native toggle`. */
export function toggles(el: Element): string[] {
  const states: string[] = [];
  el.addEventListener("toggle", (event) => {
    states.push(
      event instanceof ToggleEvent && !event.bubbles && !event.cancelable
        ? `${event.oldState}→${event.newState}`
        : "not a native toggle",
    );
  });
  return states;
}
