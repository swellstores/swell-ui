import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { mount, probe, tabFromField } from "../../../testing/probe.ts";
import "./divider.ts";

/** Mounts a divider in a 300px column. */
const divider = (html = "") =>
  mount(
    `<div style="width: 300px"><swell-divider>${html}</swell-divider></div>`,
  ).querySelector("swell-divider") as HTMLElement;
/** The lines the divider draws, as boxes; a hidden one has no width. */
const lines = (el: Element) =>
  [...(el.shadowRoot?.querySelectorAll(".line") ?? [])].map((line) =>
    line.getBoundingClientRect(),
  );
const label = (el: Element) =>
  (
    el.shadowRoot?.querySelector(".label") as HTMLElement
  ).getBoundingClientRect();
/** Waits for the divider's observer, which runs after the change. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => document.body.replaceChildren());

describe("swell-divider", () => {
  it("draws one 1px line across its width without a label, as a separator", () => {
    const el = divider();
    expect(el.getAttribute("role")).toBe("separator");
    expect(el.getBoundingClientRect().height).toBe(1);
    const [first, second] = lines(el);
    expect(first?.width).toBe(300);
    expect(second?.width).toBe(0);
    const line = el.shadowRoot?.querySelector(".line") as HTMLElement;
    expect(getComputedStyle(line).borderTopWidth).toBe("1px");
    expect(getComputedStyle(line).borderTopColor).toBe(
      probe("var(--swell-color-border)", "border-top-color"),
    );
  });

  it("puts a label between two equal lines, 14px from each, with no role", () => {
    const el = divider("or pay another way");
    expect(el.hasAttribute("role")).toBe(false);
    const [first, second] = lines(el) as [DOMRect, DOMRect];
    const text = label(el);
    expect(text.left - first.right).toBeCloseTo(14, 0);
    expect(second.left - text.right).toBeCloseTo(14, 0);
    expect(Math.abs(first.width - second.width)).toBeLessThan(1);
  });

  it("draws its label in the caption font and the secondary text color", () => {
    const el = divider("or pay another way");
    const style = getComputedStyle(
      el.shadowRoot?.querySelector(".label") as HTMLElement,
    );
    expect(style.fontSize).toBe("13px");
    expect(style.color).toBe(
      probe("var(--swell-color-secondary-foreground)", "color"),
    );
  });

  it("follows a label set, edited or cleared later", async () => {
    const el = divider();
    el.textContent = "or";
    await settle();
    expect(el.hasAttribute("role")).toBe(false);
    expect(lines(el)[1]?.width).toBeGreaterThan(0);
    (el.firstChild as Text).data = "   ";
    await settle();
    expect(el.getAttribute("role")).toBe("separator");
    expect(lines(el)[1]?.width).toBe(0);
    el.replaceChildren();
    await settle();
    expect(el.getAttribute("role")).toBe("separator");
  });

  it("keeps a role the host sets", async () => {
    const el = mount('<swell-divider role="presentation"></swell-divider>');
    expect(el.getAttribute("role")).toBe("presentation");
    el.textContent = "or";
    await settle();
    el.textContent = "";
    await settle();
    expect(el.getAttribute("role")).toBe("presentation");
  });

  it("isn't in the Tab order", async () => {
    tabFromField();
    divider("or");
    const after = mount<HTMLInputElement>('<input aria-label="After">');
    await userEvent.tab();
    expect(document.activeElement).toBe(after);
  });
});
