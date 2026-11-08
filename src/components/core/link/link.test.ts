import { afterEach, describe, expect, it } from "vitest";
import { page, server, userEvent } from "vitest/browser";
import { mount, tabFromField } from "../../../testing/probe.ts";
import "./link.ts";

const ACCENT = "rgb(58, 102, 245)";
const FOREGROUND = "rgb(14, 17, 23)";
// WebKit's Tab skips links by default, as Safari does.
const tabReachesLinks = server.browser !== "webkit";

const anchor = (el: Element) =>
  el.shadowRoot?.querySelector("a") as HTMLAnchorElement;

afterEach(() => {
  document.body.replaceChildren();
  history.replaceState(null, "", location.pathname + location.search);
});

describe("swell-link", () => {
  it("is a link named by its content, with its href", async () => {
    mount('<swell-link href="/cart">Edit</swell-link>');
    await expect
      .element(page.getByRole("link", { name: "Edit" }))
      .toHaveAttribute("href", "/cart");
  });

  it.skipIf(!tabReachesLinks)("takes focus with Tab", async () => {
    tabFromField();
    const el = mount('<swell-link href="/cart">Edit</swell-link>');
    await userEvent.tab();
    expect(el.shadowRoot?.activeElement).toBe(anchor(el));
  });

  it("follows its href on Enter", async () => {
    const el = mount('<swell-link href="#edited">Edit</swell-link>');
    el.focus();
    expect(el.shadowRoot?.activeElement).toBe(anchor(el));
    await userEvent.keyboard("{Enter}");
    expect(location.hash).toBe("#edited");
  });

  it("passes target and rel to its anchor", () => {
    const el = mount(
      '<swell-link href="/terms" target="_blank" rel="noopener">Terms</swell-link>',
    );
    expect([anchor(el).target, anchor(el).rel]).toEqual(["_blank", "noopener"]);
  });

  it("draws a primary link in the accent and a secondary one in the text color", () => {
    expect(
      getComputedStyle(anchor(mount('<swell-link href="/a">A</swell-link>')))
        .color,
    ).toBe(ACCENT);
    const secondary = getComputedStyle(
      anchor(mount('<swell-link href="/b" variant="secondary">B</swell-link>')),
    );
    expect(secondary.color).toBe(FOREGROUND);
    expect(secondary.textDecorationLine).toBe("underline");
  });

  it.skipIf(!tabReachesLinks)(
    "shows the focus outline from the focus tokens",
    async () => {
      tabFromField();
      const el = mount('<swell-link href="/a">A</swell-link>');
      await userEvent.tab();
      expect(getComputedStyle(anchor(el)).outlineWidth).toBe("2px");
      expect(getComputedStyle(anchor(el)).outlineColor).toBe(ACCENT);
    },
  );

  it("isn't a link and takes no focus without an href", async () => {
    const el = mount("<swell-link>Soon</swell-link>");
    await expect.element(page.getByRole("link")).not.toBeInTheDocument();
    el.focus();
    expect(document.activeElement).not.toBe(el);
  });

  describe("icons", () => {
    const icon = (slot: string) =>
      `<svg slot="${slot}" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"></path></svg>`;
    const box = (node: Element) => node.getBoundingClientRect();
    const middle = (node: Element) => (box(node).top + box(node).bottom) / 2;
    const text = (el: Element) => {
      const range = document.createRange();
      range.selectNodeContents(
        [...el.childNodes].find(
          (node) => node.nodeType === Node.TEXT_NODE,
        ) as Node,
      );
      return range.getBoundingClientRect();
    };

    it("draws its icons at 15px, 6px from the text, centered on it", () => {
      const el = mount(
        `<swell-link href="/back" style="font-size: 13px">${icon("start")}Back${icon("end")}</swell-link>`,
      );
      const start = el.querySelector('[slot="start"]') as SVGElement;
      const end = el.querySelector('[slot="end"]') as SVGElement;
      for (const svg of [start, end]) {
        expect([box(svg).width, box(svg).height]).toEqual([15, 15]);
        expect(Math.abs(middle(svg) - middle(anchor(el)))).toBeLessThanOrEqual(
          0.5,
        );
      }
      expect(
        Math.abs(text(el).left - box(start).right - 6),
      ).toBeLessThanOrEqual(0.5);
      expect(Math.abs(box(end).left - text(el).right - 6)).toBeLessThanOrEqual(
        0.5,
      );
    });

    it("sets start-content and end-content while it has that content", async () => {
      const el = mount(
        `<swell-link href="/back">${icon("start")}Back</swell-link>`,
      );
      expect(el.matches(":state(start-content)")).toBe(true);
      expect(el.matches(":state(end-content)")).toBe(false);
      el.insertAdjacentHTML("beforeend", icon("end"));
      el.querySelector('[slot="start"]')?.remove();
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(el.matches(":state(start-content)")).toBe(false);
      expect(el.matches(":state(end-content)")).toBe(true);
    });

    it("keeps its text on the baseline of the text around it", () => {
      const line = mount(
        `<p style="font-size: 13px">Before <swell-link href="/back">${icon("start")}Back</swell-link></p>`,
      );
      const link = line.querySelector("swell-link") as HTMLElement;
      const around = document.createRange();
      around.selectNodeContents(line.firstChild as Node);
      expect(
        Math.abs(text(link).bottom - around.getBoundingClientRect().bottom),
      ).toBeLessThanOrEqual(0.5);
    });

    it("lets a link without icons wrap with its text", () => {
      const el = mount(
        '<div style="width: 120px"><swell-link href="/terms">Read the terms of service before you pay</swell-link></div>',
      ).firstElementChild as HTMLElement;
      expect(getComputedStyle(anchor(el)).display).toBe("inline");
      expect(anchor(el).getClientRects().length).toBeGreaterThan(1);
    });

    it("ignores a hidden icon", async () => {
      const el = mount(
        `<div style="width: 120px"><swell-link href="/terms">Read the terms of service before you pay${icon("end").replace('slot="end"', 'slot="end" hidden')}</swell-link></div>`,
      ).firstElementChild as HTMLElement;
      expect(el.matches(":state(end-content)")).toBe(false);
      expect(anchor(el).getClientRects().length).toBeGreaterThan(1);
      el.querySelector("svg")?.removeAttribute("hidden");
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(el.matches(":state(end-content)")).toBe(true);
    });

    it("puts an end icon on the left in RTL", () => {
      const el = mount(
        `<div dir="rtl"><swell-link href="/next">Next${icon("end")}</swell-link></div>`,
      ).firstElementChild as HTMLElement;
      const svg = el.querySelector('[slot="end"]') as SVGElement;
      expect(box(svg).width).toBe(15);
      expect(box(svg).right).toBeLessThanOrEqual(text(el).left + 0.5);
    });

    it.skipIf(!tabReachesLinks)(
      "takes focus with Tab with its icons",
      async () => {
        tabFromField();
        const el = mount(
          `<swell-link href="/back">${icon("start")}Back</swell-link>`,
        );
        await userEvent.tab();
        expect(document.activeElement).toBe(el);
      },
    );
  });
});
