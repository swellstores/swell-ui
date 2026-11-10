import { afterEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import { mount, probe, tabFromField } from "../../../testing/probe.ts";
import { SwellQuantity } from "./quantity.ts";

const QUANTITY =
  '<swell-quantity aria-label="Quantity, House Blend" name="quantity" value="2" max="9"></swell-quantity>';

const quantity = (attributes = 'value="2" max="9"') =>
  mount<SwellQuantity>(
    `<swell-quantity aria-label="Quantity" ${attributes}></swell-quantity>`,
  );

/** − and + in the shadow root. */
const steps = (el: Element) =>
  [...(el.shadowRoot?.querySelectorAll<HTMLElement>(".step") ?? [])] as [
    HTMLElement,
    HTMLElement,
  ];

const count = (el: Element) =>
  el.shadowRoot?.querySelector(".count") as HTMLElement;

/** The events the quantity fires, in order. */
function record(el: Element): string[] {
  const events: string[] = [];
  for (const type of ["input", "change"])
    el.addEventListener(type, () => events.push(type));
  return events;
}

function finishTransitions(el: Element) {
  for (const node of el.shadowRoot?.querySelectorAll("*") ?? [])
    for (const animation of node.getAnimations()) animation.finish();
}

afterEach(() => {
  document.body.replaceChildren();
  configure({});
});

describe("swell-quantity", () => {
  describe("roles", () => {
    it("is a spinbutton named by its aria-label, with its count and limits", async () => {
      const el = mount(QUANTITY);
      await expect
        .element(
          page.getByRole("spinbutton", { name: "Quantity, House Blend" }),
        )
        .toBeInTheDocument();
      expect(el.getAttribute("aria-valuenow")).toBe("2");
      expect(el.getAttribute("aria-valuemin")).toBe("1");
      expect(el.getAttribute("aria-valuemax")).toBe("9");
      expect(count(el).textContent).toBe("2");
    });

    it("takes its name from an element in the page", async () => {
      mount(
        '<div><span id="item-name">House Blend</span><swell-quantity aria-labelledby="item-name"></swell-quantity></div>',
      );
      await expect
        .element(page.getByRole("spinbutton", { name: "House Blend" }))
        .toBeInTheDocument();
    });

    it("leaves out aria-valuemax without max", () => {
      expect(quantity("").hasAttribute("aria-valuemax")).toBe(false);
    });

    it("keeps the host's own role and tabindex", () => {
      const el = quantity('role="slider" tabindex="-1"');
      expect([el.getAttribute("role"), el.getAttribute("tabindex")]).toEqual([
        "slider",
        "-1",
      ]);
    });

    it("hides − and + and the count from screen readers", () => {
      const el = mount(QUANTITY);
      for (const node of [...steps(el), count(el)])
        expect(node.getAttribute("aria-hidden")).toBe("true");
      expect(page.getByRole("button").elements()).toHaveLength(0);
    });
  });

  describe("keyboard", () => {
    it("takes one tab stop", async () => {
      tabFromField();
      const el = mount(QUANTITY);
      const after = mount<HTMLInputElement>('<input aria-label="After">');
      await userEvent.tab();
      expect(document.activeElement).toBe(el);
      await userEvent.tab();
      expect(document.activeElement).toBe(after);
    });

    it("steps with the up and down arrows by its step", async () => {
      const el = quantity('value="3" max="9" step="2"');
      const events = record(el);
      el.focus();
      await userEvent.keyboard("{ArrowUp}");
      expect(el.value).toBe(5);
      await userEvent.keyboard("{ArrowDown}{ArrowDown}");
      expect(el.value).toBe(1);
      expect(el.getAttribute("aria-valuenow")).toBe("1");
      expect(events).toEqual([
        "input",
        "change",
        "input",
        "change",
        "input",
        "change",
      ]);
    });

    it("jumps to its limits with Home and End", async () => {
      const el = quantity();
      el.focus();
      await userEvent.keyboard("{End}");
      expect(el.value).toBe(9);
      await userEvent.keyboard("{Home}");
      expect(el.value).toBe(1);
    });

    it("stays put on End without max", async () => {
      const el = quantity('value="2"');
      const events = record(el);
      el.focus();
      await userEvent.keyboard("{End}");
      expect(el.value).toBe(2);
      expect(events).toEqual([]);
    });

    it("fires nothing at a limit", async () => {
      const el = quantity('value="9" max="9"');
      const events = record(el);
      el.focus();
      await userEvent.keyboard("{ArrowUp}{End}");
      expect(el.value).toBe(9);
      expect(events).toEqual([]);
    });

    it("leaves the arrows with Ctrl, Alt or Meta to the browser, and steps with Shift", async () => {
      const el = quantity();
      el.focus();
      await userEvent.keyboard(
        "{Control>}{ArrowUp}{/Control}{Alt>}{ArrowUp}{/Alt}{Meta>}{ArrowUp}{/Meta}",
      );
      expect(el.value).toBe(2);
      await userEvent.keyboard("{Shift>}{ArrowUp}{/Shift}");
      expect(el.value).toBe(3);
    });

    it("leaves other keys alone, even one named like an object's property", () => {
      const el = quantity();
      const key = new KeyboardEvent("keydown", {
        key: "constructor",
        bubbles: true,
        cancelable: true,
      });
      el.dispatchEvent(key);
      expect([el.value, el.getAttribute("aria-valuenow")]).toEqual([2, "2"]);
      expect(key.defaultPrevented).toBe(false);
    });

    it("leaves a key another listener has taken", async () => {
      const el = quantity();
      document.addEventListener("keydown", (event) => event.preventDefault(), {
        capture: true,
        once: true,
      });
      el.focus();
      await userEvent.keyboard("{ArrowUp}");
      expect(el.value).toBe(2);
    });

    it("keeps the arrow keys from scrolling the page", async () => {
      const el = quantity();
      const prevented: boolean[] = [];
      const listen = (event: KeyboardEvent) =>
        prevented.push(event.defaultPrevented);
      addEventListener("keydown", listen);
      el.focus();
      await userEvent.keyboard("{ArrowUp}{ArrowDown}");
      removeEventListener("keydown", listen);
      expect(prevented).toEqual([true, true]);
    });
  });

  describe("pointer", () => {
    it("steps with + and − and focuses the quantity", async () => {
      const el = quantity();
      const events = record(el);
      const [minus, plus] = steps(el);
      await userEvent.click(plus);
      expect(el.value).toBe(3);
      expect(document.activeElement).toBe(el);
      await userEvent.click(minus);
      expect(el.value).toBe(2);
      expect(events).toEqual(["input", "change", "input", "change"]);
    });

    it("takes two steps on a double click", async () => {
      const el = quantity();
      await userEvent.dblClick(steps(el)[1]);
      expect(el.value).toBe(4);
    });

    it("fades the button at a limit, which fires nothing", async () => {
      const el = quantity('value="1" max="9"');
      const events = record(el);
      const [minus, plus] = steps(el);
      expect(getComputedStyle(minus).opacity).toBe("0.5");
      expect(getComputedStyle(minus).cursor).toBe("default");
      expect(getComputedStyle(plus).opacity).toBe("1");
      expect(getComputedStyle(plus).cursor).toBe("pointer");
      await userEvent.click(minus);
      expect(el.value).toBe(1);
      expect(events).toEqual([]);
    });
  });

  describe("limits", () => {
    it.each([
      ['value="12" max="9"', 9, "1", "9"],
      ['value="0"', 1, "1", null],
      ['min="3"', 3, "3", null],
      ['min="5" max="2"', 5, "5", "5"],
      ['value="2.5"', 1, "1", null],
      ['value="4" min="many"', 4, "1", null],
      ['value="-3" min="-5"', -3, "-5", null],
    ])("with %s, counts %s from %s to %s", (attributes, value, min, max) => {
      const el = quantity(attributes);
      expect(el.value).toBe(value);
      expect(el.getAttribute("aria-valuenow")).toBe(String(value));
      expect(el.getAttribute("aria-valuemin")).toBe(min);
      expect(el.getAttribute("aria-valuemax")).toBe(max);
    });

    it.each(['step="0"', 'step="1.5"', 'step="-2"', 'step="many"'])(
      "steps by 1 with %s",
      async (attribute) => {
        const el = quantity(`value="2" ${attribute}`);
        el.focus();
        await userEvent.keyboard("{ArrowUp}");
        expect(el.value).toBe(3);
      },
    );

    it("clamps its count into the limits in effect as they change", () => {
      const el = quantity('value="5" max="9"');
      el.setAttribute("max", "3");
      expect([el.value, count(el).textContent]).toEqual([3, "3"]);
      el.setAttribute("min", "4");
      expect([el.value, el.getAttribute("aria-valuemax")]).toEqual([4, "4"]);
      el.setAttribute("min", "1");
      el.setAttribute("max", "9");
      expect(el.value).toBe(5);
      el.removeAttribute("max");
      expect(el.hasAttribute("aria-valuemax")).toBe(false);
    });

    it("keeps a count it was given at the limit that clamped it", () => {
      const el = quantity();
      el.value = 20;
      el.setAttribute("max", "30");
      expect(el.value).toBe(9);
      el.value = 8;
      el.setAttribute("max", "3");
      el.setAttribute("max", "9");
      expect(el.value).toBe(3);
    });

    it("keeps the shopper's count when its value attribute changes", async () => {
      const el = quantity();
      el.focus();
      await userEvent.keyboard("{ArrowUp}");
      el.setAttribute("value", "7");
      expect(el.value).toBe(3);
    });
  });

  describe("script", () => {
    it("takes a count from script, clamped, without events", () => {
      const el = quantity();
      const events = record(el);
      el.value = 7;
      expect([el.value, el.getAttribute("aria-valuenow")]).toEqual([7, "7"]);
      expect(count(el).textContent).toBe("7");
      el.value = 20;
      expect(el.value).toBe(9);
      el.value = Number.NaN;
      el.value = 2.5;
      el.value = null as unknown as number;
      expect(el.value).toBe(9);
      el.value = "4" as unknown as number;
      expect(el.value).toBe(4);
      expect(events).toEqual([]);
    });

    it("keeps properties set before it was defined", () => {
      const el = document.createElement(
        "swell-quantity-later",
      ) as SwellQuantity;
      el.setAttribute("max", "9");
      el.value = 5;
      el.name = "items";
      el.disabled = true;
      document.body.append(el);
      customElements.define(
        "swell-quantity-later",
        class extends SwellQuantity {},
      );
      expect([el.value, el.getAttribute("aria-valuenow")]).toEqual([5, "5"]);
      expect(el.getAttribute("name")).toBe("items");
      expect(el.getAttribute("aria-disabled")).toBe("true");
    });
  });

  describe("busy", () => {
    it("keeps its focus, count and tab stop, says it is busy and ignores steps", async () => {
      const el = quantity();
      const events = record(el);
      el.focus();
      el.busy = true;
      expect(el.getAttribute("busy")).toBe("");
      expect(el.getAttribute("aria-busy")).toBe("true");
      expect(el.hasAttribute("aria-disabled")).toBe(false);
      expect(el.tabIndex).toBe(0);
      expect(document.activeElement).toBe(el);
      await userEvent.keyboard("{ArrowUp}");
      await userEvent.click(steps(el)[1]);
      expect(el.value).toBe(2);
      expect(events).toEqual([]);
      expect(document.activeElement).toBe(el);
      el.busy = false;
      expect(el.hasAttribute("aria-busy")).toBe(false);
      await userEvent.keyboard("{ArrowUp}");
      expect(el.value).toBe(3);
      expect(events).toEqual(["input", "change"]);
    });

    it("keeps the arrows from scrolling the page while busy", () => {
      const el = quantity('value="2" max="9" busy');
      const key = new KeyboardEvent("keydown", {
        key: "ArrowDown",
        bubbles: true,
        cancelable: true,
      });
      el.dispatchEvent(key);
      expect(key.defaultPrevented).toBe(true);
      expect(el.value).toBe(2);
    });

    it("takes a count from a script while busy, as the cart answers", () => {
      const el = quantity('value="2" max="9" busy');
      el.value = 5;
      expect(count(el).textContent).toBe("5");
      expect(el.getAttribute("aria-valuenow")).toBe("5");
    });

    it("fades by control.disabled.opacity and shows the pointer it waits", () => {
      const el = quantity('value="2" max="9" busy');
      expect(getComputedStyle(el).opacity).toBe("0.5");
      expect(getComputedStyle(steps(el)[1]).cursor).toBe("progress");
    });
  });

  describe("form", () => {
    it("takes part in its form", async () => {
      const form = mount<HTMLFormElement>(`<form>${QUANTITY}</form>`);
      const el = form.querySelector("swell-quantity") as SwellQuantity;
      expect(el.form).toBe(form);
      expect(new FormData(form).get("quantity")).toBe("2");
      el.focus();
      await userEvent.keyboard("{ArrowUp}");
      expect(new FormData(form).get("quantity")).toBe("3");
      form.reset();
      expect(el.value).toBe(2);
      expect(new FormData(form).get("quantity")).toBe("2");
    });

    it("restores its state from the browser", () => {
      const el = mount<SwellQuantity>(QUANTITY);
      el.formStateRestoreCallback("4");
      expect(el.value).toBe(4);
      expect(count(el).textContent).toBe("4");
    });

    it("is disabled by a disabled fieldset", async () => {
      const form = mount<HTMLFormElement>(
        `<form><fieldset disabled>${QUANTITY}</fieldset></form>`,
      );
      const el = form.querySelector("swell-quantity") as SwellQuantity;
      expect(el.getAttribute("aria-disabled")).toBe("true");
      expect(el.hasAttribute("tabindex")).toBe(false);
      await userEvent.click(steps(el)[1], { force: true });
      expect(el.value).toBe(2);
      expect(new FormData(form).has("quantity")).toBe(false);
      (form.querySelector("fieldset") as HTMLFieldSetElement).disabled = false;
      expect(el.hasAttribute("aria-disabled")).toBe(false);
      expect(el.getAttribute("tabindex")).toBe("0");
    });

    it("is disabled by its own attribute, and enabled again", async () => {
      const el = mount<SwellQuantity>(QUANTITY);
      const events = record(el);
      el.disabled = true;
      expect(el.getAttribute("aria-disabled")).toBe("true");
      expect(el.hasAttribute("tabindex")).toBe(false);
      expect(getComputedStyle(el).opacity).toBe("0.5");
      el.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }),
      );
      await userEvent.click(steps(el)[1], { force: true });
      expect(el.value).toBe(2);
      expect(events).toEqual([]);
      el.disabled = false;
      expect(el.hasAttribute("aria-disabled")).toBe(false);
      expect(el.tabIndex).toBe(0);
    });

    it("leaves the tab order when a clone is disabled", () => {
      const clone = mount(QUANTITY).cloneNode(true) as SwellQuantity;
      document.body.append(clone);
      clone.disabled = true;
      expect(clone.hasAttribute("tabindex")).toBe(false);
    });

    it("keeps the host's own tabindex across disable and enable", () => {
      const el = document.createElement("swell-quantity");
      el.setAttribute("aria-label", "Quantity");
      el.setAttribute("max", "9");
      el.tabIndex = -1;
      document.body.append(el);
      el.disabled = true;
      el.disabled = false;
      expect(el.getAttribute("tabindex")).toBe("-1");
    });
  });

  describe("look", () => {
    it("is a pill of the control height in the palette's colors, whatever the radius configuration", () => {
      configure({
        border: { radius: "0px" },
      });
      const style = getComputedStyle(mount(QUANTITY));
      expect(style.height).toBe("48px");
      expect(style.borderTopWidth).toBe("1px");
      expect(style.borderTopLeftRadius).toBe("999px");
      expect(style.borderTopColor).toBe(
        probe("var(--swell-color-border)", "color"),
      );
      expect(style.backgroundColor).toBe(
        probe("var(--swell-color-background)"),
      );
      expect(style.color).toBe(probe("var(--swell-color-foreground)", "color"));
    });

    it.each([
      ["xsmall", 32, 12, 16],
      ["small", 40, 13, 17],
      ["medium", 48, 14, 18],
      ["large", 56, 16, 20],
      ["xlarge", 64, 18, 22],
    ])(
      "takes the control scale at size %s: %spx high, %spx count, %spx icons on square steps",
      (size, height, text, icon) => {
        const el = mount(
          QUANTITY.replace("<swell-quantity", `<swell-quantity size="${size}"`),
        );
        expect(el.getBoundingClientRect().height).toBe(height);
        for (const step of steps(el)) {
          const box = step.getBoundingClientRect();
          expect([box.width, box.height]).toEqual([height - 2, height - 2]);
          const svg = step.querySelector("svg")?.getBoundingClientRect();
          expect([svg?.width, svg?.height]).toEqual([icon, icon]);
        }
        expect(getComputedStyle(count(el)).fontSize).toBe(`${text}px`);
      },
    );

    it("draws the count at weight 700 in tabular figures, from the control text", () => {
      const style = getComputedStyle(count(mount(QUANTITY)));
      expect([style.fontSize, style.fontWeight]).toEqual(["14px", "700"]);
      expect(style.fontVariantNumeric).toBe("tabular-nums");
      expect(parseFloat(style.minWidth)).toBe(18);
      configure({ control: { font: { size: "15px" } } });
      expect(getComputedStyle(count(mount(QUANTITY))).fontSize).toBe("15px");
    });

    it("fills the step under the pointer", async () => {
      const el = mount(QUANTITY);
      const plus = steps(el)[1];
      expect(getComputedStyle(plus).backgroundColor).toBe("rgba(0, 0, 0, 0)");
      await userEvent.hover(plus);
      finishTransitions(el);
      expect(getComputedStyle(plus).backgroundColor).toBe(
        probe("var(--swell-color-secondary-background)"),
      );
    });

    it("shows the focus outline from the focus tokens on keyboard focus", async () => {
      tabFromField();
      const el = mount(QUANTITY);
      await userEvent.tab();
      const style = getComputedStyle(el);
      expect(style.outlineStyle).toBe("solid");
      expect(style.outlineWidth).toBe("2px");
      expect(style.outlineOffset).toBe("2px");
      expect(style.outlineColor).toBe(
        probe("var(--swell-focus-color)", "color"),
      );
    });

    it("puts − at the start and + at the end", () => {
      const left = (el: Element) =>
        steps(el).map((step) => step.getBoundingClientRect().left);
      const [ltrMinus = 0, ltrPlus = 0] = left(mount(QUANTITY));
      expect(ltrMinus).toBeLessThan(ltrPlus);
      const rtl = mount(`<div dir="rtl">${QUANTITY}</div>`)
        .firstElementChild as Element;
      const [rtlMinus = 0, rtlPlus = 0] = left(rtl);
      expect(rtlMinus).toBeGreaterThan(rtlPlus);
    });
  });
});
