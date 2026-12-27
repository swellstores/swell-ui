import { afterEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  emulatesForcedColors,
  inForcedColors,
  mount,
  tabFromField,
  toggles,
} from "../../../testing/probe.ts";
import "../button/button.ts";
import "../input/input.ts";
import "../lookup/lookup-list.ts";
import "../lookup/lookup-option.ts";
import "../lookup/lookup.ts";
import "../popover/popover.ts";
import "../select/select-option.ts";
import type { SwellSelect } from "../select/select.ts";
import "../select/select.ts";
import type { SwellDialog } from "./dialog.ts";
import "./dialog.ts";

const dialog = (content = "<p>Text</p>", attributes = 'heading="Booking"') =>
  mount<SwellDialog>(`<swell-dialog ${attributes}>${content}</swell-dialog>`);

const ACTIONS = '<swell-button slot="actions" type="button">Add</swell-button>';
const PARAGRAPHS = "<p>One of many lines of a long text.</p>".repeat(60);

const inner = (el: Element, selector: string) =>
  el.shadowRoot?.querySelector(selector) as HTMLElement;
const native = (el: Element) => inner(el, "dialog") as HTMLDialogElement;
const box = (element: Element) => element.getBoundingClientRect();
const tick = () => new Promise((resolve) => setTimeout(resolve));

/** Opens the dialog and finishes its entrance, so it shows its place. */
async function show(el: SwellDialog) {
  el.show();
  for (const animation of native(el).getAnimations()) animation.finish();
  await tick();
}

/** Presses the window's corner, which no dialog here covers. */
const pressOutside = () =>
  userEvent.click(document.documentElement, {
    position: { x: 4, y: 4 },
    force: true,
  });

afterEach(async () => {
  document.body.replaceChildren();
  await page.viewport(800, 600);
});

describe("swell-dialog", () => {
  describe("roles", () => {
    it("is a modal dialog named by its heading, with a close button", async () => {
      const el = dialog();
      await show(el);
      expect(native(el).matches(":modal")).toBe(true);
      await expect
        .element(page.getByRole("dialog", { name: "Booking" }))
        .toBeInTheDocument();
      await expect
        .element(page.getByRole("heading", { name: "Booking", level: 2 }))
        .toBeInTheDocument();
      await expect
        .element(page.getByRole("button", { name: "Close" }))
        .toBeInTheDocument();
    });

    it("takes its name from aria-label without a heading, and the close button from close-label", async () => {
      const el = dialog("Text", 'aria-label="Preview" close-label="Fermer"');
      await show(el);
      expect(inner(el, "swell-text").hidden).toBe(true);
      await expect
        .element(page.getByRole("dialog", { name: "Preview" }))
        .toBeInTheDocument();
      await expect
        .element(page.getByRole("button", { name: "Fermer" }))
        .toBeInTheDocument();
    });

    it("is described by its content when it has no field, and not at the side", async () => {
      const question = dialog("Delete it?");
      await show(question);
      expect(native(question).getAttribute("aria-describedby")).toBe("body");
      question.close();
      const form = dialog("<input>");
      await show(form);
      expect(native(form).hasAttribute("aria-describedby")).toBe(false);
      form.close();
      const side = dialog("Details", 'heading="A" placement="side"');
      await show(side);
      expect(native(side).hasAttribute("aria-describedby")).toBe(false);
    });
  });

  describe("open", () => {
    it("opens and closes with open, show() and close()", () => {
      const el = dialog();
      expect(native(el).open).toBe(false);
      el.setAttribute("open", "");
      expect(native(el).open).toBe(true);
      el.close();
      expect(native(el).open).toBe(false);
      expect(el.hasAttribute("open")).toBe(false);
      el.show();
      expect(native(el).open).toBe(true);
      expect(el.open).toBe(true);
      el.open = false;
      expect(native(el).open).toBe(false);
    });

    it("starts open, and takes an open set before it was defined or on the page", () => {
      expect(native(dialog("Text", 'heading="A" open')).open).toBe(true);
      const el = document.createElement("swell-dialog");
      el.open = true;
      expect(native(el).open).toBe(false);
      document.body.append(el);
      expect(native(el).open).toBe(true);
    });

    it("fires toggle as it opens and closes, by hand and by script", async () => {
      const el = dialog();
      const states = toggles(el);
      await show(el);
      await userEvent.click(page.getByRole("button", { name: "Close" }));
      await tick();
      await show(el);
      el.remove();
      await tick();
      expect(states).toEqual([
        "closed→open",
        "open→closed",
        "closed→open",
        "open→closed",
      ]);
      expect(native(el).open).toBe(false);
    });
  });

  describe("focus", () => {
    it("focuses the first field, and gives the focus back as it closes", async () => {
      const opener = tabFromField();
      const el = dialog(
        `<button>Help</button><swell-input label="Name"></swell-input><input>${ACTIONS}`,
      );
      await show(el);
      expect(el.querySelector("swell-input")?.matches(":focus-within")).toBe(
        true,
      );
      el.close();
      expect(document.activeElement).toBe(opener);
    });

    it("focuses the element with autofocus", async () => {
      const el = dialog("<input><button autofocus>Later</button>");
      await show(el);
      expect(document.activeElement).toBe(el.querySelector("button"));
    });

    it("skips a disabled and a hidden field", async () => {
      const el = dialog('<input disabled><input hidden><input id="third">');
      await show(el);
      expect(document.activeElement?.id).toBe("third");
    });

    it("focuses its body without a field, so the arrow keys scroll the content", async () => {
      const el = dialog(PARAGRAPHS + ACTIONS);
      await show(el);
      expect(el.shadowRoot?.activeElement).toBe(inner(el, ".body"));
    });

    it("stays at the start of long content whose only field is further down", async () => {
      const el = dialog(`${PARAGRAPHS}<input type="checkbox">`);
      await show(el);
      expect(inner(el, ".body").scrollTop).toBe(0);
      expect(el.shadowRoot?.activeElement).toBe(inner(el, ".body"));
    });

    it("focuses a field that a framework renders after it set open", async () => {
      const el = dialog("");
      el.open = true;
      el.innerHTML = "<input>";
      await tick();
      expect(document.activeElement).toBe(el.querySelector("input"));
    });

    it("focuses a field of the kit once it is defined", async () => {
      const el = dialog(
        "<swell-late-field></swell-late-field><swell-late></swell-late>",
      );
      await show(el);
      expect(el.shadowRoot?.activeElement).toBe(inner(el, ".body"));
      customElements.define("swell-late-field", class extends HTMLElement {});
      customElements.define(
        "swell-late",
        class extends HTMLElement {
          connectedCallback() {
            this.innerHTML = "<input>";
          }
        },
      );
      await tick();
      expect(document.activeElement).toBe(el.querySelector("input"));
    });

    it("gives the focus back when it leaves the page open", async () => {
      const opener = tabFromField();
      const el = dialog("<input>");
      await show(el);
      el.remove();
      expect(el.open).toBe(false);
      expect(document.activeElement).toBe(opener);
    });
  });

  describe("closing", () => {
    it("closes on its close button, Escape and a press outside", async () => {
      const el = dialog();
      await show(el);
      await userEvent.click(page.getByRole("button", { name: "Close" }));
      expect(el.open).toBe(false);
      await show(el);
      await userEvent.keyboard("{Escape}");
      expect(el.open).toBe(false);
      await show(el);
      await pressOutside();
      expect(el.open).toBe(false);
    });

    it("stays open on a press inside, and on one that starts inside and ends outside", async () => {
      const el = dialog("<p>Text</p>");
      await show(el);
      await userEvent.click(el.querySelector("p") as Element);
      expect(el.open).toBe(true);
      el.querySelector("p")?.dispatchEvent(
        new PointerEvent("pointerdown", { bubbles: true, composed: true }),
      );
      // The browser sends the click to the closest box around both ends of the press.
      native(el).dispatchEvent(new MouseEvent("click", { bubbles: true }));
      expect(el.open).toBe(true);
    });

    it("closes only by its button and script while persistent", async () => {
      const el = dialog("<input>", 'heading="A" persistent');
      await show(el);
      await userEvent.keyboard("{Escape}");
      await userEvent.keyboard("{Escape}");
      await userEvent.keyboard("{Escape}");
      await pressOutside();
      expect(el.open).toBe(true);
      expect(native(el).open).toBe(true);
      await userEvent.click(page.getByRole("button", { name: "Close" }));
      expect(el.open).toBe(false);
    });

    it("stays open while persistent after the button with the focus went", async () => {
      const el = dialog("<button>Next</button>", 'heading="A" persistent');
      await show(el);
      el.querySelector("button")?.focus();
      el.replaceChildren("Done");
      for (let press = 0; press < 3; press++)
        await userEvent.keyboard("{Escape}");
      expect(native(el).open).toBe(true);
    });

    it("closes when the page no longer draws it, such as in a row that is filtered out", async () => {
      const opener = tabFromField();
      const el = dialog();
      await show(el);
      (el.parentElement as HTMLElement).hidden = true;
      await expect.poll(() => el.open).toBe(false);
      expect(document.body.style.overflow).toBe("");
      expect(document.activeElement).toBe(opener);
    });

    it("stays open when a file input inside is canceled", async () => {
      const el = dialog('<input type="file">');
      await show(el);
      el.querySelector("input")?.dispatchEvent(
        new Event("cancel", { bubbles: true }),
      );
      expect(el.open).toBe(true);
    });

    it("follows the native dialog when the browser closes it", async () => {
      const el = dialog();
      await show(el);
      native(el).close();
      await expect.poll(() => el.open).toBe(false);
      expect(document.body.style.overflow).toBe("");
    });
  });

  describe("popups inside", () => {
    const SELECT = `<swell-select label="Room"><swell-select-option value="a">Garden</swell-select-option><swell-select-option value="b">Loft</swell-select-option></swell-select>`;
    const LOOKUP = `<swell-lookup label="City"><swell-lookup-list><swell-lookup-option>Portland</swell-lookup-option></swell-lookup-list></swell-lookup>`;
    const POPOVER = `<swell-popover aria-label="Why"><button slot="trigger">Why</button>Because</swell-popover>`;

    const openers: [string, string, (el: Element) => Promise<void>][] = [
      [
        "select",
        SELECT,
        async (el) => {
          (el.querySelector("swell-select") as HTMLElement).focus();
          await userEvent.keyboard("{ArrowDown}");
        },
      ],
      [
        "lookup",
        LOOKUP,
        async (el) => {
          (el.querySelector("swell-lookup") as HTMLElement).focus();
          await userEvent.keyboard("P");
        },
      ],
      [
        "popover",
        POPOVER,
        async (el) => {
          await userEvent.click(el.querySelector("button") as Element);
          await tick();
        },
      ],
    ];
    const popup = (el: Element, tag: string) => {
      const root = el.querySelector(`swell-${tag}`)?.shadowRoot;
      return Boolean(root?.querySelector(":popover-open"));
    };

    it.each(openers)(
      "Escape and a press outside close an open %s before the dialog",
      async (tag, markup, open) => {
        const el = dialog(markup, 'heading="A" size="small"');
        await show(el);
        for (const close of [
          () => userEvent.keyboard("{Escape}"),
          pressOutside,
        ]) {
          await open(el);
          expect(popup(el, tag)).toBe(true);
          await close();
          expect(popup(el, tag)).toBe(false);
          expect(el.open).toBe(true);
          await close();
          expect(el.open).toBe(false);
          await show(el);
        }
      },
    );

    it("finds an open popup in the shadow root of an element inside", async () => {
      const el = dialog("<div></div>");
      const root = el.querySelector("div")?.attachShadow({ mode: "open" });
      (root as ShadowRoot).innerHTML = SELECT;
      await show(el);
      const select = root?.querySelector("swell-select") as HTMLElement;
      select.focus();
      await userEvent.keyboard("{ArrowDown}");
      await pressOutside();
      expect(select.matches(":state(open)")).toBe(false);
      expect(el.open).toBe(true);
      await pressOutside();
      expect(el.open).toBe(false);
    });

    it("keeps the list of a select under its field as the body scrolls", async () => {
      const el = dialog(`${SELECT}${PARAGRAPHS}`);
      await show(el);
      const select = el.querySelector("swell-select") as SwellSelect;
      select.focus();
      await userEvent.keyboard("{ArrowDown}");
      const list = select.shadowRoot?.querySelector(
        ":popover-open",
      ) as HTMLElement;
      for (const each of list.getAnimations()) each.finish();
      const gap = () => box(list).top - box(select).bottom;
      const before = gap();
      const top = box(select).top;
      inner(el, ".body").scrollTop = 20;
      await new Promise((resolve) => requestAnimationFrame(resolve));
      await tick();
      expect(box(select).top).toBeCloseTo(top - 20, 0);
      expect(gap()).toBeCloseTo(before, 0);
    });
  });

  describe("content", () => {
    it("shows its foot only with actions", async () => {
      const el = dialog("Text");
      await show(el);
      const foot = inner(el, ".foot");
      expect(foot.checkVisibility()).toBe(false);
      el.insertAdjacentHTML("beforeend", ACTIONS);
      await tick();
      expect(foot.checkVisibility()).toBe(true);
      el.querySelector("swell-button")?.remove();
      await tick();
      expect(foot.checkVisibility()).toBe(false);
    });

    it("scrolls long content between its heading and its actions", async () => {
      const el = dialog(PARAGRAPHS + ACTIONS);
      await show(el);
      const body = inner(el, ".body");
      await expect.poll(() => body.tabIndex).toBe(0);
      expect(body.scrollHeight).toBeGreaterThan(body.clientHeight);
      expect(box(native(el)).bottom).toBeLessThanOrEqual(innerHeight);
      expect(box(inner(el, ".foot")).bottom).toBeLessThanOrEqual(
        box(native(el)).bottom,
      );
      body.scrollTop = 100;
      await expect
        .poll(() => native(el).classList.contains("scrolled"))
        .toBe(true);
    });

    it("makes its body no Tab stop while everything fits", async () => {
      const el = dialog("Text");
      await show(el);
      expect(inner(el, ".body").tabIndex).toBe(-1);
    });

    it("keeps a long heading and content without spaces in its box", async () => {
      await page.viewport(320, 600);
      const word = "Unbreakable".repeat(12);
      const el = dialog(word, `heading="${word}"`);
      await show(el);
      expect(native(el).scrollWidth).toBeLessThanOrEqual(
        native(el).clientWidth,
      );
      expect(inner(el, ".body").scrollWidth).toBeLessThanOrEqual(
        inner(el, ".body").clientWidth,
      );
    });

    it("submits a form around it, and one its action names", async () => {
      const submitted: string[] = [];
      const form = mount<HTMLFormElement>(
        `<form id="around"><swell-dialog heading="A" open><input>
          <swell-button slot="actions" type="submit">Save</swell-button></swell-dialog></form>`,
      );
      const listen = (each: HTMLFormElement) =>
        each.addEventListener("submit", (event) => {
          event.preventDefault();
          submitted.push(each.id);
        });
      listen(form);
      await userEvent.click(page.getByRole("button", { name: "Save" }));
      form.remove();
      const el = dialog(
        `<form id="inside"><input></form><swell-button slot="actions" type="submit" form="inside">Send</swell-button>`,
      );
      listen(el.querySelector("form") as HTMLFormElement);
      await show(el);
      await userEvent.click(page.getByRole("button", { name: "Send" }));
      expect(submitted).toEqual(["around", "inside"]);
    });
  });

  describe("place", () => {
    it.each([
      ["small", 400, 400],
      ["medium", 560, 520],
      ["large", 820, 720],
    ])(
      "is %s: %ipx wide in the middle and %ipx at the side",
      async (size, middle, side) => {
        await page.viewport(1200, 800);
        const el = dialog("Text", `heading="A" size="${size}"`);
        await show(el);
        expect(box(native(el)).width).toBe(middle);
        expect(box(native(el)).left).toBe((1200 - middle) / 2);
        el.setAttribute("placement", "side");
        for (const each of native(el).getAnimations()) each.finish();
        expect(box(native(el)).width).toBe(side);
        expect(box(native(el)).right).toBe(1200);
        expect(box(native(el)).height).toBe(800);
      },
    );

    it("opens at the left side from right to left", async () => {
      const el = dialog("Text", 'heading="A" placement="side" dir="rtl"');
      await show(el);
      expect(box(native(el)).left).toBe(0);
    });

    it.each(["", 'placement="side"'])(
      "is a sheet at the bottom of a phone's window: %s",
      async (attributes) => {
        await page.viewport(375, 700);
        const el = dialog("Text", `heading="A" ${attributes}`);
        await show(el);
        const place = box(native(el));
        expect([place.left, place.width]).toEqual([0, 375]);
        expect(place.bottom).toBe(700);
        expect(place.height).toBeLessThan(300);
        el.innerHTML = PARAGRAPHS;
        expect(box(native(el)).height).toBe(652);
      },
    );
  });

  describe("the page behind", () => {
    it("doesn't scroll while a dialog is open, until the last one closes", async () => {
      document.body.style.overflow = "clip";
      const [first, second] = [dialog(), dialog()];
      await show(first);
      expect(document.body.style.overflow).toBe("hidden");
      await show(second);
      first.close();
      expect(document.body.style.overflow).toBe("hidden");
      second.remove();
      expect(document.body.style.overflow).toBe("clip");
      document.body.style.overflow = "";
    });
  });

  describe("a dialog over a dialog", () => {
    it("closes one at a time and gives the focus back to the one below", async () => {
      const opener = tabFromField();
      const first = dialog('<input id="first">');
      const second = dialog('<input id="second">');
      await show(first);
      await show(second);
      expect(document.activeElement?.id).toBe("second");
      await userEvent.keyboard("{Escape}");
      expect([first.open, second.open]).toEqual([true, false]);
      expect(document.activeElement?.id).toBe("first");
      await userEvent.keyboard("{Escape}");
      expect(first.open).toBe(false);
      expect(document.activeElement).toBe(opener);
    });

    it.each([
      ["leave the page", (el: SwellDialog) => el.remove()],
      ["close", (el: SwellDialog) => el.close()],
    ])(
      "gives the focus back to what opened the first when both %s together",
      async (_, end) => {
        const opener = tabFromField();
        const first = dialog("<input>");
        const second = dialog("<input>");
        await show(first);
        await show(second);
        end(first);
        end(second);
        expect(document.activeElement).toBe(opener);
      },
    );

    it("works inside the other's content too", async () => {
      const outer = dialog(
        '<input id="outer"><swell-dialog heading="Inner">Sure?</swell-dialog>',
      );
      const inside = outer.querySelector("swell-dialog") as SwellDialog;
      await show(outer);
      await show(inside);
      await pressOutside();
      expect([outer.open, inside.open]).toEqual([true, false]);
      await pressOutside();
      expect(outer.open).toBe(false);
    });
  });

  it.runIf(emulatesForcedColors)("has a visible edge in forced colors", () =>
    inForcedColors(async () => {
      const el = dialog();
      await show(el);
      expect(getComputedStyle(native(el)).borderTopStyle).toBe("solid");
      expect(getComputedStyle(native(el)).borderTopWidth).not.toBe("0px");
    }),
  );
});
