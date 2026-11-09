import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import { mount, probe, tabFromField } from "../../../testing/probe.ts";
import "../button/button.ts";
import "./status.ts";

const DANGER = "rgb(215, 55, 61)";
const TRANSPARENT = "rgba(0, 0, 0, 0)";

const message = (el: Element) =>
  el.shadowRoot?.querySelector('[part="message"]') as HTMLElement;
const icon = (el: Element) =>
  el.shadowRoot?.querySelector(".icon") as HTMLElement;

const regions = (el: Element) =>
  [
    ...(el.shadowRoot?.querySelectorAll(".announcement") ?? []),
  ] as HTMLElement[];

afterEach(() => {
  document.body.replaceChildren();
  configure({});
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("swell-status", () => {
  it("announces a danger message as an alert", async () => {
    mount('<swell-status type="danger">Card declined</swell-status>');
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Card declined");
    await expect.element(page.getByRole("status")).not.toBeInTheDocument();
  });

  it.each(['type="success"', 'type="warning"', ""])(
    "announces %s as a status",
    async (type) => {
      mount(`<swell-status ${type}>Saved</swell-status>`);
      await expect.element(page.getByRole("status")).toHaveTextContent("Saved");
      await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
    },
  );

  it("changes the icon when the type changes", () => {
    const el = mount('<swell-status type="success">Saved</swell-status>');
    const success = icon(el).innerHTML;
    el.setAttribute("type", "danger");
    expect(icon(el).innerHTML).not.toBe(success);
  });

  it("tints a filled message with its type's color", () => {
    const el = mount(
      '<swell-status type="danger">Card declined</swell-status>',
    );
    expect(getComputedStyle(message(el)).backgroundColor).toBe(
      probe("rgb(215 55 61 / 9%)"),
    );
    expect(getComputedStyle(message(el)).borderTopColor).toBe(
      probe("rgb(215 55 61 / 35%)"),
    );
    configure({
      components: {
        status: {
          type: {
            danger: {
              color: { background: "#112233", border: "#445566" },
            },
          },
        },
      },
    });
    expect(getComputedStyle(message(el)).backgroundColor).toBe(
      "rgb(17, 34, 51)",
    );
    expect(getComputedStyle(message(el)).borderTopColor).toBe(
      "rgb(68, 85, 102)",
    );
    expect(getComputedStyle(icon(el)).color).toBe(DANGER);
  });

  it("keeps the background and border of a message without a type", () => {
    const el = mount("<swell-status>Note</swell-status>");
    expect(getComputedStyle(message(el)).backgroundColor).toBe(
      probe("var(--swell-color-secondary-background)"),
    );
  });

  it("keeps the full color in the border of an outline message", () => {
    const el = mount(
      '<swell-status type="danger" appearance="outline">A</swell-status>',
    );
    expect(getComputedStyle(message(el)).borderTopColor).toBe(DANGER);
  });

  it("draws an 18px icon with a thin stroke, 12px from the text", () => {
    const el = mount('<swell-status type="success">Saved</swell-status>');
    const box = icon(el).getBoundingClientRect();
    expect([box.width, box.height]).toEqual([18, 18]);
    const svg = icon(el).querySelector("svg") as SVGElement;
    expect(svg.getAttribute("viewBox")).toBe("0 0 24 24");
    expect(svg.getAttribute("stroke-width")).toBe("1.75");
    expect(getComputedStyle(message(el)).columnGap).toBe("12px");
  });

  it.each([
    ["xsmall", 12, 10, 12],
    ["medium", 14, 12, 13],
    ["xlarge", 18, 16, 17],
  ])(
    "takes its measures from the text of size %s: %spx text, %spx padding, a plain message %spx",
    (size, text, block, plain) => {
      const el = mount(
        `<swell-status type="success" size="${size}">Saved</swell-status>`,
      );
      const style = getComputedStyle(message(el));
      expect(style.fontSize).toBe(`${text}px`);
      expect([style.paddingTop, style.paddingLeft, style.columnGap]).toEqual([
        `${block}px`,
        `${block + 4}px`,
        `${block}px`,
      ]);
      expect(icon(el).getBoundingClientRect().width).toBe(text + 4);
      el.setAttribute("appearance", "quiet");
      expect(getComputedStyle(message(el)).paddingTop).toBe(`${text}px`);
      el.setAttribute("appearance", "plain");
      const small = getComputedStyle(message(el));
      expect([small.fontSize, small.columnGap]).toEqual([
        `${plain}px`,
        `${plain - 7}px`,
      ]);
      expect(icon(el).getBoundingClientRect().width).toBe(plain + 2);
    },
  );

  it("slides in", () => {
    const el = mount('<swell-status type="success">Saved</swell-status>');
    const [entrance] = message(el).getAnimations();
    const effect = entrance?.effect as KeyframeEffect | null;
    const [from] = effect?.getKeyframes() ?? [];
    expect([from?.opacity, from?.transform]).toEqual(["0", "translateY(-6px)"]);
    expect(effect?.getTiming().duration).toBe(450);
  });

  it("drops the background in outline and the border and padding in plain", () => {
    const outline = mount(
      '<swell-status type="danger" appearance="outline">A</swell-status>',
    );
    expect(getComputedStyle(message(outline)).backgroundColor).toBe(
      TRANSPARENT,
    );
    const plain = mount(
      '<swell-status type="danger" appearance="plain">B</swell-status>',
    );
    expect(getComputedStyle(message(plain)).borderTopWidth).toBe("0px");
    expect(getComputedStyle(message(plain)).paddingTop).toBe("0px");
  });

  it.each(["", 'type="nope"'])(
    "shows no icon and a plain border with %s",
    (type) => {
      const el = mount(`<swell-status ${type}>Note</swell-status>`);
      expect(icon(el).hidden).toBe(true);
      expect(getComputedStyle(message(el)).borderTopColor).toBe(
        probe("var(--swell-color-border)", "border-top-color"),
      );
    },
  );

  it("colors a success message with the global success color", () => {
    const el = mount('<swell-status type="success">Saved</swell-status>');
    expect(getComputedStyle(icon(el)).color).toBe("rgb(18, 148, 94)");
    configure({ color: { success: "#0a7d4a" } });
    expect(getComputedStyle(icon(el)).color).toBe("rgb(10, 125, 74)");
    configure({
      color: { success: "#0a7d4a" },
      components: {
        status: { type: { success: { color: { accent: "#123456" } } } },
      },
    });
    expect(getComputedStyle(icon(el)).color).toBe("rgb(18, 52, 86)");
  });

  it("follows the configured appearance", () => {
    const el = mount('<swell-status type="success">Saved</swell-status>');
    configure({ components: { status: { appearance: "outline" } } });
    expect(el.matches(":state(outline)")).toBe(true);
  });

  it("isn't focusable, and Tab reaches the controls inside it", async () => {
    tabFromField();
    const el = mount(
      '<swell-status type="danger">Declined <swell-button>Retry</swell-button></swell-status>',
    );
    expect(el.tabIndex).toBe(-1);
    await userEvent.tab();
    expect(document.activeElement).toBe(el.querySelector("swell-button"));
  });

  describe("announcement", () => {
    const later = (ms = 100) => vi.advanceTimersByTimeAsync(ms);

    it("announces a status added after the page loaded", async () => {
      vi.useFakeTimers();
      const el = mount('<swell-status type="success">Saved</swell-status>');
      expect(regions(el).map((region) => region.textContent)).toEqual([""]);
      await later();
      expect(regions(el)).toHaveLength(1);
      expect(regions(el)[0]?.getAttribute("role")).toBe("status");
      expect(regions(el)[0]?.textContent).toBe("Saved");
      expect(message(el).hasAttribute("role")).toBe(false);
    });

    it("announces a danger status as an alert", async () => {
      vi.useFakeTimers();
      const el = mount('<swell-status type="danger">Declined</swell-status>');
      await later();
      expect(regions(el)[0]?.getAttribute("role")).toBe("alert");
    });

    it("announces a new text in a fresh region", async () => {
      vi.useFakeTimers();
      const el = mount("<swell-status>Saved</swell-status>");
      await later();
      const first = regions(el)[0];
      el.textContent = "Shipping changed to   Express.";
      await later(0);
      await later();
      expect(regions(el)).toHaveLength(1);
      expect(regions(el)[0]).not.toBe(first);
      expect(regions(el)[0]?.textContent).toBe("Shipping changed to Express.");
    });

    it("announces only the latest of quick changes", async () => {
      vi.useFakeTimers();
      const el = mount("<swell-status>One</swell-status>");
      await later();
      el.textContent = "Two";
      await later(0);
      el.textContent = "Three";
      await later(0);
      await later();
      expect(regions(el).map((region) => region.textContent)).toEqual([
        "Three",
      ]);
    });

    it("announces a type change", async () => {
      vi.useFakeTimers();
      const el = mount('<swell-status type="success">Checked</swell-status>');
      await later();
      el.setAttribute("type", "danger");
      await later();
      expect(regions(el)[0]?.getAttribute("role")).toBe("alert");
      expect(regions(el)[0]?.textContent).toBe("Checked");
    });

    it("clears the announcement after 7 seconds", async () => {
      vi.useFakeTimers();
      const el = mount("<swell-status>Saved</swell-status>");
      await later();
      await later(7000);
      expect(regions(el)).toHaveLength(0);
      expect(vi.getTimerCount()).toBe(0);
    });

    it("stays silent on connect while the page loads, and announces later changes", async () => {
      vi.useFakeTimers();
      const readyState = vi
        .spyOn(document, "readyState", "get")
        .mockReturnValue("loading");
      const el = mount("<swell-status>Delivery in 3 days</swell-status>");
      await later();
      expect(regions(el)).toHaveLength(0);
      readyState.mockRestore();
      el.textContent = "Delivery in 2 days";
      await later(0);
      await later();
      expect(regions(el)[0]?.textContent).toBe("Delivery in 2 days");
    });

    it("isn't announced again when it moves", async () => {
      vi.useFakeTimers();
      const el = mount("<swell-status>Saved</swell-status>");
      await later();
      await later(7000);
      mount("<div></div>").append(el);
      await later();
      expect(regions(el)).toHaveLength(0);
    });

    it("stops when removed", () => {
      vi.useFakeTimers();
      const el = mount("<swell-status>Saved</swell-status>");
      el.remove();
      expect(vi.getTimerCount()).toBe(0);
      expect(regions(el)).toHaveLength(0);
    });

    it("announces nothing when empty", async () => {
      vi.useFakeTimers();
      const el = mount("<swell-status></swell-status>");
      await later();
      expect(regions(el)).toHaveLength(0);
    });
  });

  describe("start icon", () => {
    const PERSON =
      '<svg slot="start" viewBox="0 0 24 24" aria-hidden="true"><title>Person</title><circle cx="12" cy="7" r="4"></circle></svg>';
    const start = (el: Element) =>
      el.querySelector('[slot="start"]') as SVGElement;
    const typeIcon = (el: Element) =>
      el.shadowRoot?.querySelector(".type") as HTMLElement;
    const hidden = PERSON.replace('slot="start"', 'slot="start" hidden');
    const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
    const width = (node: Element | null | undefined) =>
      node?.getBoundingClientRect().width ?? 0;

    it("draws the start icon of a message without a type in status.color.accent", () => {
      const el = mount(
        `<swell-status>${PERSON}Signed in as Ana</swell-status>`,
      );
      expect(getComputedStyle(start(el)).color).toBe(
        getComputedStyle(message(el)).color,
      );
      configure({ components: { status: { color: { accent: "#112233" } } } });
      expect(getComputedStyle(start(el)).color).toBe("rgb(17, 34, 51)");
      el.setAttribute("appearance", "quiet");
      expect(getComputedStyle(start(el)).color).toBe(
        getComputedStyle(message(el)).color,
      );
    });

    it("shows the type's icon while its start icon is hidden", async () => {
      const el = mount(
        `<swell-status type="danger">${hidden}Card declined</swell-status>`,
      );
      expect(width(start(el))).toBe(0);
      expect(width(typeIcon(el).querySelector("svg"))).toBe(18);
      start(el).removeAttribute("hidden");
      await tick();
      expect(width(start(el))).toBe(18);
      expect(width(typeIcon(el).querySelector("svg"))).toBe(0);
    });

    it("keeps no icon box for a hidden start icon on a message without a type", () => {
      const el = mount(`<swell-status>${hidden}Signed in</swell-status>`);
      expect(width(icon(el))).toBe(0);
    });

    it("doesn't announce again when a start icon is added", async () => {
      vi.useFakeTimers();
      const el = mount("<swell-status>Signed in</swell-status>");
      await vi.advanceTimersByTimeAsync(100);
      const first = regions(el)[0];
      el.insertAdjacentHTML("afterbegin", PERSON);
      await vi.advanceTimersByTimeAsync(0);
      await vi.advanceTimersByTimeAsync(100);
      expect(regions(el)).toHaveLength(1);
      expect(regions(el)[0]).toBe(first);
    });

    it("shows a start icon on a message without a type, in the text color", () => {
      const el = mount(
        `<swell-status>${PERSON}Sign in to use your saved addresses.</swell-status>`,
      );
      const box = start(el).getBoundingClientRect();
      expect([box.width, box.height]).toEqual([18, 18]);
      expect(getComputedStyle(start(el)).color).toBe(
        getComputedStyle(message(el)).color,
      );
    });

    it("replaces the type's icon with its start icon, in the type's color", () => {
      const el = mount(
        `<swell-status type="danger">${PERSON}Card declined</swell-status>`,
      );
      expect(typeIcon(el).getBoundingClientRect().width).toBe(0);
      expect(start(el).getBoundingClientRect().width).toBe(18);
      expect(getComputedStyle(start(el)).color).toBe(DANGER);
    });

    it("hides the start icon from screen readers", () => {
      const el = mount(`<swell-status>${PERSON}Signed in</swell-status>`);
      const slot = start(el).assignedSlot as HTMLSlotElement;
      expect(slot.closest('[aria-hidden="true"]')).not.toBeNull();
    });

    it("follows a start icon added after it connects", async () => {
      const el = mount("<swell-status>Signed in</swell-status>");
      expect(icon(el).getBoundingClientRect().width).toBe(0);
      el.insertAdjacentHTML("afterbegin", PERSON);
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(start(el).getBoundingClientRect().width).toBe(18);
    });

    it("leaves comments a framework puts in out of the announcement", async () => {
      vi.useFakeTimers();
      const el = mount(
        "<swell-status><!--v-if-->Saved<!--?lit$1$--></swell-status>",
      );
      await vi.advanceTimersByTimeAsync(100);
      expect(regions(el)[0]?.textContent).toBe("Saved");
    });

    it("leaves the start icon out of the announcement", async () => {
      vi.useFakeTimers();
      const el = mount(`<swell-status>${PERSON}Signed in</swell-status>`);
      await vi.advanceTimersByTimeAsync(100);
      expect(regions(el)[0]?.textContent).toBe("Signed in");
    });
  });
  describe("end content", () => {
    const BANNER =
      'Have an account? Sign in for faster checkout.<swell-button slot="end" size="xsmall" type="button">Sign in</swell-button>';
    const end = (el: Element) =>
      el.querySelector('[slot="end"]') as HTMLElement;

    it("lays out a message of several inline parts as one text", () => {
      const el = mount("<swell-status>Card<b>declined</b></swell-status>");
      const range = document.createRange();
      range.selectNodeContents(el.firstChild as Text);
      const b = el.querySelector("b") as HTMLElement;
      expect(
        Math.abs(
          b.getBoundingClientRect().left - range.getBoundingClientRect().right,
        ),
      ).toBeLessThan(1);
    });

    it("puts the end content at the end of the row, centered, 12px from the edge", () => {
      const el = mount(`<swell-status>${BANNER}</swell-status>`);
      expect(el.matches(":state(end-content)")).toBe(true);
      const box = message(el).getBoundingClientRect();
      const button = end(el).getBoundingClientRect();
      expect(box.right - 1 - button.right).toBeCloseTo(12, 0);
      const range = document.createRange();
      range.selectNodeContents(el.firstChild as Text);
      const text = range.getBoundingClientRect();
      expect(
        Math.abs(text.top + text.height / 2 - (button.top + button.height / 2)),
      ).toBeLessThan(1);
    });

    it("keeps a message without end content aligned to the top", () => {
      const el = mount("<swell-status>Saved</swell-status>");
      expect(el.matches(":state(end-content)")).toBe(false);
      expect(getComputedStyle(message(el)).alignItems).not.toBe("center");
    });

    it("follows end content that is hidden or added later", async () => {
      const el = mount(
        BANNER.replace('slot="end"', 'slot="end" hidden').replace(
          /^/,
          "<swell-status>",
        ) + "</swell-status>",
      );
      expect(el.matches(":state(end-content)")).toBe(false);
      end(el).hidden = false;
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(el.matches(":state(end-content)")).toBe(true);
      end(el).remove();
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(el.matches(":state(end-content)")).toBe(false);
      el.insertAdjacentHTML(
        "beforeend",
        '<swell-button slot="end" size="xsmall">Sign in</swell-button>',
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(el.matches(":state(end-content)")).toBe(true);
    });

    it("leaves the end content out of the announcement", async () => {
      vi.useFakeTimers();
      const el = mount(`<swell-status>${BANNER}</swell-status>`);
      await vi.advanceTimersByTimeAsync(100);
      expect(regions(el)[0]?.textContent).toBe(
        "Have an account? Sign in for faster checkout.",
      );
    });

    it("lets Tab reach the end content", async () => {
      tabFromField();
      const el = mount(`<swell-status>${BANNER}</swell-status>`);
      await userEvent.tab();
      expect(document.activeElement).toBe(end(el));
    });
  });

  describe("quiet and plain", () => {
    const PERSON =
      '<svg slot="start" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7" r="4"></circle></svg>';

    it("draws a quiet note in the quiet palette, without a border or the type's icon", () => {
      const el = mount(
        '<swell-status appearance="quiet" type="danger">Enter your address to see delivery dates.</swell-status>',
      );
      expect(el.matches(":state(quiet)")).toBe(true);
      const style = getComputedStyle(message(el));
      expect(style.backgroundColor).toBe(
        probe("var(--swell-color-secondary-background)"),
      );
      expect(style.color).toBe(
        probe("var(--swell-color-secondary-foreground)", "color"),
      );
      expect(style.borderTopWidth).toBe("0px");
      expect([style.paddingTop, style.paddingInlineStart]).toEqual([
        "14px",
        "16px",
      ]);
      expect(icon(el).getBoundingClientRect().width).toBe(0);
    });

    it("keeps the role of its type and a host's start icon in a quiet note", async () => {
      vi.useFakeTimers();
      const el = mount(
        `<swell-status appearance="quiet" type="danger">${PERSON}Declined</swell-status>`,
      );
      await vi.advanceTimersByTimeAsync(100);
      expect(regions(el)[0]?.getAttribute("role")).toBe("alert");
      const start = el.querySelector("svg") as SVGElement;
      expect(start.getBoundingClientRect().width).toBe(18);
    });

    it("gets its type's look back when it stops being quiet, without a new announcement", async () => {
      vi.useFakeTimers();
      const el = mount(
        '<swell-status appearance="quiet" type="danger">Declined</swell-status>',
      );
      await vi.advanceTimersByTimeAsync(100);
      expect(el.matches(":state(typed)")).toBe(false);
      el.setAttribute("appearance", "filled");
      expect(el.matches(":state(typed)")).toBe(true);
      expect(icon(el).getBoundingClientRect().width).toBe(18);
      expect(regions(el).map((region) => region.textContent)).toEqual([
        "Declined",
      ]);
    });

    it("takes quiet from its attribute only", () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      configure({ components: { status: { appearance: "quiet" } } as never });
      const el = mount('<swell-status type="danger">Declined</swell-status>');
      expect(el.matches(":state(quiet)")).toBe(false);
      expect(warn).toHaveBeenCalled();
    });

    it("draws a plain message as a field error: 13px, 600, a 15px icon 6px from the text", () => {
      const el = mount(
        '<swell-status appearance="plain" type="danger">Check the 2 highlighted fields.</swell-status>',
      );
      const style = getComputedStyle(message(el));
      expect([style.fontSize, style.fontWeight, style.columnGap]).toEqual([
        "13px",
        "600",
        "6px",
      ]);
      expect(style.color).toBe(DANGER);
      const box = icon(el).getBoundingClientRect();
      expect([box.width, box.height]).toEqual([15, 15]);
    });

    it.each(["success", "warning", ""])(
      "keeps the text color of a plain message of type %s",
      (type) => {
        const el = mount(
          `<swell-status appearance="plain" type="${type}">Saved</swell-status>`,
        );
        expect(getComputedStyle(message(el)).color).toBe(
          probe("var(--swell-color-foreground)", "color"),
        );
      },
    );
  });
});
