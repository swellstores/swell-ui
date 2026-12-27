import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import {
  emulatesForcedColors,
  inForcedColors,
  mount,
  probe,
  toggles,
} from "../../../testing/probe.ts";
import "../button/button.ts";
import type { SwellDialog } from "../dialog/dialog.ts";
import "../dialog/dialog.ts";
import "../divider/divider.ts";
import type { SwellMenuItem } from "./menu-item.ts";
import type { SwellMenu } from "./menu.ts";
import "./menu.ts";

const TRIGGER =
  '<swell-button slot="trigger" type="button">Actions</swell-button>';
const ITEMS = `
  <swell-menu-item id="edit">Edit</swell-menu-item>
  <swell-menu-item id="off" disabled>Email</swell-menu-item>
  <swell-menu-item id="export">Export</swell-menu-item>
  <swell-divider></swell-divider>
  <swell-menu-item id="delete" variant="destructive">Delete</swell-menu-item>`;

const menu = (items = ITEMS, attributes = "", trigger = TRIGGER) =>
  mount<SwellMenu>(`<swell-menu ${attributes}>${trigger}${items}</swell-menu>`);

const panel = (el: Element) =>
  el.shadowRoot?.querySelector('[part="panel"]') as HTMLElement;
const trigger = (el: Element) =>
  el.querySelector('[slot="trigger"]') as HTMLElement;
const isOpen = (el: Element) => panel(el).matches(":popover-open");
const item = (el: Element, id: string) =>
  el.querySelector(`#${id}`) as SwellMenuItem;
const anchor = (each: Element) =>
  each.shadowRoot?.querySelector("a") as HTMLAnchorElement;
const active = () => document.activeElement?.id;
const box = (element: Element) => element.getBoundingClientRect();
const tick = () => new Promise((resolve) => setTimeout(resolve));

/** Opens the menu from its trigger. */
async function open(el: Element) {
  trigger(el).focus();
  await userEvent.keyboard("{Enter}");
  await tick();
}

afterEach(() => {
  document.body.replaceChildren();
  configure({});
});

describe("swell-menu", () => {
  describe("roles", () => {
    it("is a menu of menu items, named by its trigger", async () => {
      const el = menu();
      expect(trigger(el).getAttribute("aria-haspopup")).toBe("menu");
      expect(trigger(el).getAttribute("aria-expanded")).toBe("false");
      await open(el);
      expect(trigger(el).getAttribute("aria-expanded")).toBe("true");
      await expect
        .element(page.getByRole("menu", { name: "Actions" }))
        .toBeInTheDocument();
      expect(page.getByRole("menuitem").elements().length).toBe(4);
      await expect
        .element(page.getByRole("menuitem", { name: "Email" }))
        .toHaveAttribute("aria-disabled", "true");
    });

    it("takes its name from its own aria-label first, then its trigger's", async () => {
      const el = menu(
        ITEMS,
        "",
        '<button slot="trigger" aria-label="More">⋯</button>',
      );
      await open(el);
      expect(panel(el).getAttribute("aria-label")).toBe("More");
      el.setAttribute("aria-label", "Booking");
      expect(panel(el).getAttribute("aria-label")).toBe("Booking");
    });

    it("makes a link of an item with href, which is one menu item and never two", async () => {
      const el = menu(
        '<swell-menu-item id="go" href="#there" target="_blank" rel="noopener">Go</swell-menu-item>',
      );
      const go = item(el, "go");
      await open(el);
      expect(page.getByRole("menuitem").elements()).toEqual([anchor(go)]);
      expect(anchor(go).getAttribute("href")).toBe("#there");
      expect(anchor(go).target).toBe("_blank");
      expect(anchor(go).rel).toBe("noopener");
      expect(go.hasAttribute("role")).toBe(false);
      go.disabled = true;
      expect(anchor(go).hasAttribute("href")).toBe(false);
      expect(go.getAttribute("role")).toBe("menuitem");
      go.disabled = false;
      go.removeAttribute("href");
      expect(anchor(go).hasAttribute("role")).toBe(false);
      expect(go.getAttribute("role")).toBe("menuitem");
    });

    it("takes its marks off a trigger that leaves", async () => {
      const el = menu();
      const moved = trigger(el);
      document.body.append(moved);
      await tick();
      expect(moved.hasAttribute("aria-haspopup")).toBe(false);
      expect(moved.hasAttribute("aria-expanded")).toBe(false);
    });
  });

  describe("keyboard", () => {
    it.each(["{Enter}", " "])(
      "opens on the first item with %s",
      async (key) => {
        const el = menu();
        trigger(el).focus();
        await userEvent.keyboard(key);
        await tick();
        expect(isOpen(el)).toBe(true);
        expect(active()).toBe("edit");
      },
    );

    it("opens on the first item with the down arrow and on the last with the up arrow", async () => {
      const el = menu();
      trigger(el).focus();
      await userEvent.keyboard("{ArrowDown}");
      expect(active()).toBe("edit");
      await userEvent.keyboard("{Escape}");
      expect(isOpen(el)).toBe(false);
      expect(document.activeElement).toBe(trigger(el));
      await userEvent.keyboard("{ArrowUp}");
      expect(active()).toBe("delete");
    });

    it("moves with the arrows around the ends, Home and End, past disabled items and dividers", async () => {
      const el = menu();
      await open(el);
      const path: (string | undefined)[] = [];
      for (const key of [
        "{ArrowDown}",
        "{ArrowDown}",
        "{ArrowDown}",
        "{ArrowUp}",
        "{ArrowUp}",
        "{Home}",
        "{End}",
      ]) {
        await userEvent.keyboard(key);
        path.push(active());
      }
      expect(path).toEqual([
        "export",
        "delete",
        "edit",
        "delete",
        "export",
        "edit",
        "delete",
      ]);
    });

    it("finds an item by its first letters", async () => {
      const el = menu();
      await open(el);
      await userEvent.keyboard("ex");
      expect(active()).toBe("export");
      await new Promise((resolve) => setTimeout(resolve, 550));
      await userEvent.keyboard("d");
      expect(active()).toBe("delete");
    });

    it("leaves the arrow keys and letters of a field beside it alone", async () => {
      const el = menu();
      const field = mount<HTMLInputElement>("<input>");
      field.focus();
      await userEvent.keyboard("{ArrowDown}e");
      expect(isOpen(el)).toBe(false);
      expect(field.value).toBe("e");
    });

    it("closes with Tab, and the focus goes on from its trigger", async () => {
      const el = menu();
      const after = mount<HTMLInputElement>("<input>");
      await open(el);
      await userEvent.tab();
      expect(isOpen(el)).toBe(false);
      expect(document.activeElement).toBe(after);
    });

    it("focuses itself when it has no item to choose", async () => {
      const el = menu("<swell-menu-item disabled>None</swell-menu-item>");
      await open(el);
      expect(el.shadowRoot?.activeElement).toBe(panel(el));
      await userEvent.keyboard("{ArrowDown}{Escape}");
      expect(isOpen(el)).toBe(false);
      expect(document.activeElement).toBe(trigger(el));
    });
  });

  describe("choice", () => {
    it.each([
      ["a press", (each: Element) => userEvent.click(each)],
      ["Enter", () => userEvent.keyboard("{Enter}")],
      ["Space", () => userEvent.keyboard(" ")],
    ])(
      "fires one click on %s, once the menu closed and its trigger has the focus",
      async (_, choose) => {
        const el = menu();
        const seen: unknown[] = [];
        item(el, "edit").addEventListener("click", () =>
          seen.push([el.open, document.activeElement === trigger(el)]),
        );
        await open(el);
        await choose(item(el, "edit"));
        expect(seen).toEqual([[false, true]]);
        expect(isOpen(el)).toBe(false);
        await tick();
        expect(isOpen(el)).toBe(false);
      },
    );

    it("fires no click on a disabled item and stays open", async () => {
      const el = menu();
      const click = vi.fn();
      const outside = vi.fn();
      item(el, "off").addEventListener("click", click);
      el.addEventListener("click", outside);
      await open(el);
      outside.mockClear();
      await userEvent.click(item(el, "off"), { force: true });
      item(el, "off").click();
      expect(click).not.toHaveBeenCalled();
      expect(outside).not.toHaveBeenCalled();
      expect(isOpen(el)).toBe(true);
    });

    it.each([
      ["a press", (each: Element) => userEvent.click(each)],
      ["Enter", () => userEvent.keyboard("{Enter}")],
      ["Space", () => userEvent.keyboard(" ")],
    ])("follows a link on %s", async (_, choose) => {
      const el = menu(
        `<swell-menu-item id="go" href="#${Math.random()}">Go</swell-menu-item>`,
      );
      const clicks = vi.fn();
      item(el, "go").addEventListener("click", clicks);
      await open(el);
      expect(active()).toBe("go");
      await choose(item(el, "go"));
      await expect
        .poll(() => location.hash)
        .toBe(item(el, "go").getAttribute("href"));
      expect(clicks).toHaveBeenCalledTimes(1);
      expect(isOpen(el)).toBe(false);
      history.replaceState(null, "", location.pathname + location.search);
    });

    it("gives the focus back to its trigger after the dialog an item opens", async () => {
      const el = menu();
      const dialog = mount<SwellDialog>(
        '<swell-dialog heading="Delete it?">Sure?</swell-dialog>',
      );
      item(el, "delete").addEventListener("click", () => dialog.show());
      await open(el);
      await userEvent.keyboard("{End}{Enter}");
      expect(dialog.open).toBe(true);
      await tick();
      await userEvent.keyboard("{Escape}");
      expect(dialog.open).toBe(false);
      expect(document.activeElement).toBe(trigger(el));
    });
  });

  describe("script", () => {
    it("opens and closes with open, without moving the focus, and fires toggle", async () => {
      const el = menu();
      const states = toggles(el);
      el.open = true;
      expect(isOpen(el)).toBe(true);
      expect(el.contains(document.activeElement)).toBe(false);
      await tick();
      el.open = false;
      await tick();
      expect(states).toEqual(["closed→open", "open→closed"]);
    });

    it("names an item by its text", () => {
      const el = menu(
        '<swell-menu-item id="a"><svg slot="start"><title>Pen</title></svg> Edit\n <b>all</b><!-- x --></swell-menu-item>',
      );
      expect(item(el, "a").label).toBe("Edit all");
    });
  });

  describe("look", () => {
    it("keeps long labels and many items in the window", async () => {
      await page.viewport(320, 480);
      const el = menu(
        `<swell-menu-item>${"Unbreakable".repeat(9)}</swell-menu-item>` +
          "<swell-menu-item>Move</swell-menu-item>".repeat(40),
      );
      el.open = true;
      for (const each of panel(el).getAnimations()) each.finish();
      const place = box(panel(el));
      expect(place.left).toBeGreaterThanOrEqual(0);
      expect(place.right).toBeLessThanOrEqual(320);
      expect(place.bottom).toBeLessThanOrEqual(480);
      expect(panel(el).scrollWidth).toBeLessThanOrEqual(panel(el).clientWidth);
      expect(panel(el).scrollHeight).toBeGreaterThan(panel(el).clientHeight);
      await page.viewport(800, 600);
    });

    it("sizes its items by the size of the menu, 24px high at least", () => {
      const el = menu();
      el.open = true;
      for (const each of panel(el).getAnimations()) each.finish();
      const height = () => box(item(el, "edit")).height;
      const heights = ["xsmall", "small", "medium", "large", "xlarge"].map(
        (size) => {
          el.setAttribute("size", size);
          return height();
        },
      );
      expect(heights).toEqual([...heights].sort((a, b) => a - b));
      expect(new Set(heights).size).toBeGreaterThan(3);
      expect(Math.min(...heights)).toBeGreaterThanOrEqual(24);
    });

    it("colors a destructive item", () => {
      const el = menu();
      expect(getComputedStyle(item(el, "delete")).color).toBe(
        probe("var(--swell-color-destructive-accent)", "color"),
      );
    });

    it.runIf(emulatesForcedColors)(
      "highlights the focused item in forced colors",
      async () => {
        const el = menu();
        await open(el);
        await inForcedColors(() => {
          expect(
            getComputedStyle(anchor(item(el, "edit"))).backgroundColor,
          ).toBe(probe("Highlight"));
        });
      },
    );
  });
});
