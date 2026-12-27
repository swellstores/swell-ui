import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { mount } from "../../../testing/probe.ts";
import "./empty.ts";

const part = (el: Element, selector: string) =>
  el.shadowRoot?.querySelector(selector) as HTMLElement;

afterEach(() => document.body.replaceChildren());

describe("swell-empty", () => {
  it("shows its heading, of level 2 unless `level` says another, and only when it has one", async () => {
    const el = mount('<swell-empty heading="No repairs yet"></swell-empty>');
    const heading = (level: number) =>
      page.getByRole("heading", { name: "No repairs yet", level });
    await expect.element(heading(2)).toBeVisible();
    el.setAttribute("level", "3");
    await expect.element(heading(3)).toBeVisible();
    el.setAttribute("level", "often");
    await expect.element(heading(2)).toBeVisible();
    el.removeAttribute("heading");
    expect(part(el, ".heading").checkVisibility()).toBe(false);
  });

  it("draws the box of an icon only around one", async () => {
    const el = mount("<swell-empty>Nothing.</swell-empty>");
    expect(part(el, ".icon").checkVisibility()).toBe(false);
    el.insertAdjacentHTML("beforeend", '<svg slot="start"></svg>');
    await expect.poll(() => part(el, ".icon").checkVisibility()).toBe(true);
    expect(part(el, ".icon").getBoundingClientRect().width).toBe(44);
  });

  it("keeps a word without a break in its box", () => {
    const el = mount(
      `<div style="width: 200px"><swell-empty heading="${"m".repeat(90)}">${"m".repeat(90)}</swell-empty></div>`,
    );
    expect(el.scrollWidth).toBe(200);
  });
});
