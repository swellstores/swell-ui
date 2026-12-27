import { afterEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import { mount, probe, tabFromField, toggles } from "../../../testing/probe.ts";
import "../button/button.ts";
import "../link/link.ts";
import "../radio/radio.ts";
import type { SwellPopover } from "./popover.ts";
import "./popover.ts";

const TRIGGER = `<swell-button slot="trigger" type="button" size="xsmall" variant="secondary" appearance="outline">English · USD</swell-button>`;

const popover = (
  content = "<button>First</button><button>Last</button>",
  attributes = "",
) =>
  `<swell-popover aria-label="Language and currency" ${attributes}>${TRIGGER}${content}</swell-popover>`;

const PICKER = popover(`
  <swell-radio aria-label="Language" value="de" appearance="button">
    <swell-radio-option value="en">English</swell-radio-option>
    <swell-radio-option value="de">Deutsch</swell-radio-option>
    <swell-radio-option value="ru">Русский</swell-radio-option>
  </swell-radio>`);

const panel = (el: Element) =>
  el.shadowRoot?.querySelector('[part="panel"]') as HTMLElement;
const trigger = (el: Element) =>
  el.querySelector('[slot="trigger"]') as HTMLElement;
const isOpen = (el: Element) => panel(el).matches(":popover-open");
const button = (el: Element, name: string) =>
  [...el.querySelectorAll("button")].find(
    (each) => each.textContent === name,
  ) as HTMLButtonElement;
const box = (element: Element) => element.getBoundingClientRect();
/** Lets a deferred toggle run: the trigger's default waits for every click handler on the page. */
const tick = () => new Promise((resolve) => setTimeout(resolve));
/** Two edges within half a pixel: Firefox lays boxes out at fractions of a pixel. */
const near = (a: number, b: number) => Math.abs(a - b) < 0.5;

/** Opens the popover from script and finishes its entrance, so the panel shows its place. */
function show(el: SwellPopover) {
  el.open = true;
  for (const animation of panel(el).getAnimations()) animation.finish();
}

afterEach(() => {
  document.body.replaceChildren();
  configure({});
});

describe("swell-popover", () => {
  describe("roles", () => {
    it("is a dialog named by its aria-label, and its trigger tells whether it is open", async () => {
      const el = mount<SwellPopover>(popover());
      expect(trigger(el).getAttribute("aria-expanded")).toBe("false");
      el.open = true;
      expect(trigger(el).getAttribute("aria-expanded")).toBe("true");
      await expect
        .element(page.getByRole("dialog", { name: "Language and currency" }))
        .toBeInTheDocument();
      el.setAttribute("aria-label", "Language");
      expect(panel(el).getAttribute("aria-label")).toBe("Language");
    });
  });

  describe("keyboard", () => {
    it("opens from its trigger with Enter and focuses its first control", async () => {
      tabFromField();
      const el = mount<SwellPopover>(popover());
      await userEvent.tab();
      expect(document.activeElement).toBe(trigger(el));
      await userEvent.keyboard("{Enter}");
      expect(isOpen(el)).toBe(true);
      expect(el.open).toBe(true);
      expect(document.activeElement).toBe(button(el, "First"));
    });

    it("opens from its trigger with Space", async () => {
      const el = mount<SwellPopover>(popover());
      trigger(el).focus();
      await userEvent.keyboard(" ");
      expect(isOpen(el)).toBe(true);
      expect(document.activeElement).toBe(button(el, "First"));
    });

    it("closes on Escape and gives the focus back to its trigger", async () => {
      const el = mount<SwellPopover>(popover());
      trigger(el).focus();
      await userEvent.keyboard("{Enter}");
      await userEvent.keyboard("{Escape}");
      expect(isOpen(el)).toBe(false);
      expect(el.open).toBe(false);
      expect(trigger(el).getAttribute("aria-expanded")).toBe("false");
      expect(document.activeElement).toBe(trigger(el));
    });

    it("opens from a link without href, which tells whether it is open, and gives the focus back to it", async () => {
      tabFromField();
      const el = mount<SwellPopover>(
        popover().replace(
          TRIGGER,
          '<swell-link slot="trigger" appearance="plain">Why a phone number?</swell-link>',
        ),
      );
      await userEvent.tab();
      expect(document.activeElement).toBe(trigger(el));
      await userEvent.keyboard("{Enter}");
      expect(isOpen(el)).toBe(true);
      expect(document.activeElement).toBe(button(el, "First"));
      await expect
        .element(page.getByRole("button", { name: "Why a phone number?" }))
        .toHaveAttribute("aria-expanded", "true");
      await userEvent.keyboard("{Escape}");
      expect(isOpen(el)).toBe(false);
      expect(trigger(el).getAttribute("aria-expanded")).toBe("false");
      expect(document.activeElement).toBe(trigger(el));
    });

    it("closes when the focus leaves it past its last control", async () => {
      const el = mount<SwellPopover>(popover());
      const after = mount<HTMLInputElement>('<input aria-label="After">');
      trigger(el).focus();
      await userEvent.keyboard("{Enter}");
      button(el, "Last").focus();
      await userEvent.tab();
      expect(document.activeElement).toBe(after);
      expect(isOpen(el)).toBe(false);
      expect(el.open).toBe(false);
    });

    it("closes when the focus moves into a frame", async () => {
      const el = mount<SwellPopover>(popover());
      const frame = mount<HTMLIFrameElement>(
        '<iframe title="Card number" srcdoc="<input aria-label=Card>"></iframe>',
      );
      trigger(el).focus();
      await userEvent.keyboard("{Enter}");
      button(el, "Last").focus();
      await userEvent.tab();
      await new Promise((resolve) => setTimeout(resolve));
      expect(document.activeElement).toBe(frame);
      expect(isOpen(el)).toBe(false);
      expect(el.open).toBe(false);
    });

    it("stays open when the focus goes back to its trigger", async () => {
      const el = mount<SwellPopover>(popover());
      trigger(el).focus();
      await userEvent.keyboard("{Enter}");
      await userEvent.tab({ shift: true });
      expect(document.activeElement).toBe(trigger(el));
      expect(isOpen(el)).toBe(true);
    });

    it("focuses the chosen option of a radio group and stays open on a choice", async () => {
      const el = mount<SwellPopover>(PICKER);
      const [, de, ru] = el.querySelectorAll("swell-radio-option");
      trigger(el).focus();
      await userEvent.keyboard("{Enter}");
      expect(document.activeElement).toBe(de);
      await userEvent.keyboard("{ArrowRight}");
      expect(document.activeElement).toBe(ru);
      expect(isOpen(el)).toBe(true);
    });
  });

  describe("pointer", () => {
    it("opens on a press of its trigger and closes on a second", async () => {
      const el = mount<SwellPopover>(popover());
      await userEvent.click(trigger(el));
      expect(isOpen(el)).toBe(true);
      await userEvent.click(trigger(el));
      expect(isOpen(el)).toBe(false);
      expect(el.open).toBe(false);
    });

    it("closes on a press outside, which keeps its own focus", async () => {
      const outside = mount<HTMLInputElement>('<input aria-label="Outside">');
      const el = mount<SwellPopover>(popover());
      await userEvent.click(trigger(el));
      await userEvent.click(outside);
      expect(isOpen(el)).toBe(false);
      expect(el.open).toBe(false);
      expect(document.activeElement).toBe(outside);
    });

    it("stays open on a pressed choice", async () => {
      const el = mount<SwellPopover>(PICKER);
      await userEvent.click(trigger(el));
      await userEvent.click(page.getByRole("radio", { name: "Русский" }));
      expect(isOpen(el)).toBe(true);
    });

    it("gives the focus back to its trigger on Escape after a press on its text", async () => {
      const el = mount<SwellPopover>(
        popover("<button>First</button><p>Prices update right away.</p>"),
      );
      await userEvent.click(trigger(el));
      await userEvent.click(el.querySelector("p") as HTMLElement);
      await userEvent.keyboard("{Escape}");
      expect(isOpen(el)).toBe(false);
      expect(document.activeElement).toBe(trigger(el));
    });

    it("stays closed when a handler on the page cancels the press, as a framework's delegated handler does", async () => {
      const el = mount<SwellPopover>(popover());
      const prevent = (event: Event) => event.preventDefault();
      document.addEventListener("click", prevent);
      try {
        await userEvent.click(trigger(el));
        await tick();
        expect(isOpen(el)).toBe(false);
      } finally {
        document.removeEventListener("click", prevent);
      }
    });

    it("stays closed when a listener cancels the press", async () => {
      const el = mount<SwellPopover>(popover());
      trigger(el).addEventListener("click", (event) => event.preventDefault());
      await userEvent.click(trigger(el));
      expect(isOpen(el)).toBe(false);
    });
  });

  describe("script", () => {
    it("opens and closes from open without moving the focus", () => {
      const field = tabFromField();
      const el = mount<SwellPopover>(popover());
      el.open = true;
      expect(isOpen(el)).toBe(true);
      expect(document.activeElement).toBe(field);
      el.open = false;
      expect(isOpen(el)).toBe(false);
      expect(document.activeElement).toBe(field);
    });

    it("opens on connect with open", () => {
      expect(isOpen(mount(popover(undefined, "open")))).toBe(true);
    });

    it("tells a trigger added later whether it is open", async () => {
      const el = mount<SwellPopover>(
        '<swell-popover aria-label="Note"><p>Note</p></swell-popover>',
      );
      el.insertAdjacentHTML("afterbegin", TRIGGER);
      await new Promise((resolve) => setTimeout(resolve));
      expect(trigger(el).getAttribute("aria-expanded")).toBe("false");
    });

    it("takes aria-expanded off a trigger that leaves its slot", async () => {
      const el = mount<SwellPopover>(popover());
      const moved = trigger(el);
      document.body.append(moved);
      await tick();
      expect(moved.hasAttribute("aria-expanded")).toBe(false);
    });

    it("closes when it leaves the page", () => {
      const el = mount<SwellPopover>(popover());
      el.open = true;
      el.remove();
      expect(el.open).toBe(false);
      document.body.append(el);
      expect(isOpen(el)).toBe(false);
    });
  });

  describe("toggle event", () => {
    it("fires toggle as its trigger, Escape and a press outside open and close it", async () => {
      const outside = mount<HTMLInputElement>('<input aria-label="Outside">');
      const el = mount<SwellPopover>(popover());
      const states = toggles(el);
      await userEvent.click(trigger(el));
      await tick();
      await userEvent.keyboard("{Escape}");
      await tick();
      await userEvent.click(trigger(el));
      await tick();
      await userEvent.click(outside);
      await tick();
      expect(states).toEqual([
        "closed→open",
        "open→closed",
        "closed→open",
        "open→closed",
      ]);
    });

    it("fires toggle when the focus leaves it", async () => {
      const el = mount<SwellPopover>(popover());
      mount('<input aria-label="After">');
      const states = toggles(el);
      await userEvent.click(trigger(el));
      await tick();
      button(el, "Last").focus();
      await userEvent.tab();
      await tick();
      expect(el.open).toBe(false);
      expect(states).toEqual(["closed→open", "open→closed"]);
    });

    it("fires toggle when script changes open, once for the changes of one task", async () => {
      const el = mount<SwellPopover>(popover());
      const states = toggles(el);
      el.open = true;
      await tick();
      el.open = false;
      el.open = true;
      await tick();
      el.open = false;
      await tick();
      expect(states).toEqual(["closed→open", "open→closed"]);
    });

    it("fires toggle as it starts open and as it leaves the page open", async () => {
      const el = mount<SwellPopover>(popover(undefined, "open"));
      const states = toggles(el);
      await tick();
      el.remove();
      await tick();
      expect(states).toEqual(["closed→open", "open→closed"]);
    });

    it("fires the close of the popover it pushes out before its own open, as native popovers do", async () => {
      const [a, b] = [
        mount<SwellPopover>(popover()),
        mount<SwellPopover>(popover()),
      ];
      b.open = true;
      await tick();
      const order: string[] = [];
      for (const [name, el] of [
        ["a", a],
        ["b", b],
      ] as const)
        el.addEventListener("toggle", (event) =>
          order.push(`${name} ${event.newState}`),
        );
      a.open = true;
      await tick();
      expect(order).toEqual(["b closed", "a open"]);
    });

    it("fires one more toggle when a listener changes open", async () => {
      const el = mount<SwellPopover>(popover());
      const states = toggles(el);
      el.addEventListener("toggle", () => (el.open = false), { once: true });
      el.open = true;
      await tick();
      expect(el.open).toBe(false);
      expect(isOpen(el)).toBe(false);
      expect(states).toEqual(["closed→open", "open→closed"]);
    });
  });

  describe("placement", () => {
    it("sits 12px under its trigger, at the trigger's start edge", () => {
      const el = mount<SwellPopover>(
        `<div style="padding: 40px">${popover()}</div>`,
      ).firstElementChild as SwellPopover;
      show(el);
      expect(box(panel(el)).top).toBe(box(trigger(el)).bottom + 12);
      expect(box(panel(el)).left).toBe(box(trigger(el)).left);
    });

    it("sits there too when it opens before the slot around it is drawn", async () => {
      const cell = mount('<div style="margin: 80px"></div>');
      const root = cell.attachShadow({ mode: "open" });
      cell.innerHTML = popover("<p>Text</p>", "open");
      const el = cell.firstElementChild as SwellPopover;
      root.append(document.createElement("slot"));
      await expect
        .poll(() => near(box(panel(el)).left, box(trigger(el)).left))
        .toBe(true);
      expect(box(panel(el)).top).toBeGreaterThan(box(trigger(el)).bottom);
    });

    it("lines up with the trigger's end edge near the window's end", () => {
      const el = mount<SwellPopover>(
        `<div style="display: flex; justify-content: flex-end; padding: 0 16px">${popover('<div style="width: 320px">Content</div>')}</div>`,
      ).firstElementChild as SwellPopover;
      show(el);
      expect(near(box(panel(el)).right, box(trigger(el)).right)).toBe(true);
    });

    it("mirrors in RTL", () => {
      const el = mount<SwellPopover>(
        `<div dir="rtl" style="padding: 0 40px">${popover('<div style="width: 320px">Content</div>')}</div>`,
      ).firstElementChild as SwellPopover;
      show(el);
      expect(near(box(panel(el)).right, box(trigger(el)).right)).toBe(true);
    });

    it("lines up with the trigger's end edge in RTL near the window's start", () => {
      const el = mount<SwellPopover>(
        `<div dir="rtl" style="display: flex; justify-content: flex-end; padding: 0 16px">${popover('<div style="width: 320px">Content</div>')}</div>`,
      ).firstElementChild as SwellPopover;
      show(el);
      expect(near(box(panel(el)).left, box(trigger(el)).left)).toBe(true);
    });

    it("opens above its trigger when there is no room below", () => {
      const el = mount<SwellPopover>(
        `<div style="position: fixed; bottom: 8px; left: 40px">${popover()}</div>`,
      ).firstElementChild as SwellPopover;
      show(el);
      expect(box(panel(el)).bottom).toBe(box(trigger(el)).top - 12);
    });

    it("is at most the window less 16px wide", () => {
      const el = mount<SwellPopover>(
        popover('<div style="width: 5000px">Wide</div>'),
      );
      show(el);
      const panelBox = box(panel(el));
      const window = document.documentElement.clientWidth;
      expect(near(panelBox.width, window - 16)).toBe(true);
      expect(panelBox.left).toBeGreaterThanOrEqual(0);
      expect(panelBox.right).toBeLessThanOrEqual(window);
    });
  });

  describe("look", () => {
    it("draws its panel from the overlay tokens, with padding 16 and a shadow", () => {
      configure({ overlay: { border: { radius: "12px" } } });
      const el = mount<SwellPopover>(popover());
      el.open = true;
      const style = getComputedStyle(panel(el));
      expect(style.backgroundColor).toBe(
        probe("var(--swell-overlay-color-background)"),
      );
      expect(style.borderTopWidth).toBe("1px");
      expect(style.borderTopColor).toBe(
        probe("var(--swell-overlay-color-border)", "color"),
      );
      expect(style.borderTopLeftRadius).toBe("12px");
      expect(style.paddingTop).toBe("16px");
      expect(style.boxShadow).toContain("0px 20px 40px -18px");
      configure({ overlay: { color: { shadow: "#112233" } } });
      expect(getComputedStyle(panel(el)).boxShadow).toContain(
        "rgb(17, 34, 51)",
      );
    });

    it("grows from the middle of its trigger", () => {
      const el = mount<SwellPopover>(
        `<div style="display: flex; justify-content: flex-end; padding: 0 16px">${popover('<div style="width: 320px">Content</div>')}</div>`,
      ).firstElementChild as SwellPopover;
      show(el);
      const [x = "", y = ""] = getComputedStyle(
        panel(el),
      ).transformOrigin.split(" ");
      const middle = (box(trigger(el)).left + box(trigger(el)).right) / 2;
      expect(near(box(panel(el)).left + parseFloat(x), middle)).toBe(true);
      expect(parseFloat(y)).toBe(0);
    });

    it("pops in from .96 of its size, from its trigger's side", () => {
      configure({ motion: { duration: { base: "10000ms" } } });
      const el = mount<SwellPopover>(popover());
      el.open = true;
      const [from] =
        (
          panel(el).getAnimations()[0]?.effect as KeyframeEffect | undefined
        )?.getKeyframes() ?? [];
      const matrix = new DOMMatrix(String(from?.transform));
      expect(matrix.a).toBeCloseTo(0.96, 3);
      expect(matrix.f).toBeLessThan(0);
    });
  });
});
