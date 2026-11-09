import { afterEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import { mount, tabFromField } from "../../../testing/probe.ts";
import "../chip/chip.ts";
import "../input/input.ts";
import "../link/link.ts";
import "../radio/radio.ts";
import "../select/select-option.ts";
import "../select/select.ts";
import type { SwellDisclosure } from "./disclosure.ts";
import "./disclosure.ts";

const TRIGGER =
  '<swell-link slot="trigger" appearance="plain">Add apartment</swell-link>';
const FIELD = '<swell-input label="Apartment"></swell-input>';
const disclosure = (content = FIELD, attributes = "") =>
  mount<SwellDisclosure>(
    `<swell-disclosure ${attributes}>${TRIGGER}${content}</swell-disclosure>`,
  );

const trigger = (el: Element) =>
  el.querySelector('[slot="trigger"]') as HTMLElement;
const content = (el: Element) =>
  el.shadowRoot?.querySelector('[part="content"]') as HTMLElement;
const input = (el: Element) => el.querySelector("input") as HTMLInputElement;
const triggerButton = () => page.getByRole("button", { name: "Add apartment" });
/** The transitions that run on the content's rows. */
const rows = (el: Element) =>
  content(el)
    .getAnimations()
    .filter(
      (animation) =>
        animation instanceof CSSTransition &&
        animation.transitionProperty === "grid-template-rows",
    ) as CSSTransition[];

afterEach(() => {
  document.body.replaceChildren();
  configure({});
});

describe("swell-disclosure", () => {
  it("keeps its content hidden and out of the Tab order while closed", async () => {
    tabFromField();
    const el = disclosure();
    const after = mount<HTMLInputElement>('<input aria-label="After">');
    expect(el.open).toBe(false);
    expect(content(el).getBoundingClientRect().height).toBe(0);
    expect(getComputedStyle(input(el)).visibility).toBe("hidden");
    await userEvent.tab();
    expect(document.activeElement).toBe(trigger(el));
    await userEvent.tab();
    expect(document.activeElement).toBe(after);
  });

  it("opens on a click: hides the trigger, shows the content and focuses its first field", async () => {
    const el = disclosure();
    await userEvent.click(triggerButton());
    expect(el.open).toBe(true);
    expect(el.hasAttribute("open")).toBe(true);
    expect(trigger(el).getBoundingClientRect().width).toBe(0);
    expect(getComputedStyle(input(el)).visibility).toBe("visible");
    expect(document.activeElement).toBe(input(el));
  });

  it.each(["{Enter}", " "])("opens on %s", async (key) => {
    tabFromField();
    const el = disclosure();
    await userEvent.tab();
    await userEvent.keyboard(key);
    expect(el.open).toBe(true);
    expect(document.activeElement).toBe(input(el));
  });

  it.each([
    [
      "a select",
      '<swell-select label="Country"><swell-select-option value="US">United States</swell-select-option></swell-select>',
      "swell-select",
    ],
    ["a button", '<button type="button">Apply</button>', "button"],
  ])("focuses %s", async (_, html, selector) => {
    const el = disclosure(html);
    await userEvent.click(triggerButton());
    expect(document.activeElement).toBe(el.querySelector(selector));
  });

  it.each([
    [
      "a hidden field",
      '<swell-input label="State" hidden></swell-input><swell-input label="City"></swell-input>',
      "swell-input:not([hidden]) input",
    ],
    [
      "a disabled select",
      '<swell-select label="Country" disabled><swell-select-option value="US">United States</swell-select-option></swell-select><swell-input label="City"></swell-input>',
      "input",
    ],
    [
      "a closed disclosure's field",
      '<swell-disclosure><swell-link slot="trigger" appearance="plain">Add a note</swell-link><swell-input label="Note"></swell-input></swell-disclosure>',
      ":scope > swell-disclosure > swell-link",
    ],
  ])("skips %s it can't focus", async (_, html, selector) => {
    const el = disclosure(html);
    await userEvent.click(triggerButton());
    expect(document.activeElement).toBe(el.querySelector(selector));
  });

  it.each([
    [
      "a link",
      '<swell-link href="#terms">Terms</swell-link>',
      "swell-link[href]",
    ],
    [
      "a chip",
      '<swell-chip remove-label="Remove WELCOME10">WELCOME10</swell-chip>',
      "swell-chip",
    ],
  ])("focuses %s", async (_, html, selector) => {
    const el = disclosure(html);
    await userEvent.click(triggerButton());
    expect(document.activeElement).toBe(el.querySelector(selector));
  });

  it("doesn't scroll its content while it expands to the focused field", async () => {
    configure({ motion: { duration: { slow: "20s" } } });
    const el = disclosure();
    await userEvent.click(triggerButton());
    expect(
      (el.shadowRoot?.querySelector(".clip") as HTMLElement).scrollTop,
    ).toBe(0);
  });

  it("stays closed when a handler on the page cancels the press, as a framework's delegated handler does", async () => {
    const el = disclosure();
    const prevent = (event: Event) => event.preventDefault();
    document.addEventListener("click", prevent);
    try {
      await userEvent.click(triggerButton());
      await new Promise((resolve) => setTimeout(resolve));
      expect(el.open).toBe(false);
    } finally {
      document.removeEventListener("click", prevent);
    }
  });

  it("stays closed when the host cancels the press", async () => {
    const el = disclosure();
    trigger(el).addEventListener("click", (event) => event.preventDefault());
    await userEvent.click(triggerButton());
    expect(el.open).toBe(false);
  });

  it("leaves the focus alone when the host closes it with the focus outside", async () => {
    const el = disclosure();
    await userEvent.click(triggerButton());
    const outside = mount<HTMLInputElement>('<input aria-label="Outside">');
    outside.focus();
    el.open = false;
    expect(document.activeElement).toBe(outside);
  });

  it("closes with the transition and keeps its closing content out of the Tab order", async () => {
    configure({ motion: { duration: { slow: "20s" } } });
    const el = disclosure(FIELD, "open");
    const after = mount<HTMLInputElement>('<input aria-label="After">');
    input(el).focus();
    // WebKit transitions only from a style it has computed, and getAnimations() doesn't compute one.
    void getComputedStyle(content(el)).gridTemplateRows;
    el.open = false;
    void getComputedStyle(content(el)).gridTemplateRows;
    expect(rows(el)).toHaveLength(1);
    expect(getComputedStyle(input(el)).visibility).toBe("visible");
    expect(document.activeElement).toBe(trigger(el));
    await userEvent.tab();
    expect(document.activeElement).toBe(after);
  });

  it("leaves the focus alone when its text is clicked", async () => {
    const el = disclosure("<p>Your order ships in a gift box.</p>", "open");
    await userEvent.click(page.getByText("Your order ships in a gift box."));
    expect(el.shadowRoot?.activeElement ?? null).toBeNull();
  });

  it("keeps room for the focus outline the tokens draw", () => {
    configure({ focus: { width: "3px", offset: "3px" } });
    const el = disclosure(FIELD, "open");
    const clip = getComputedStyle(
      el.shadowRoot?.querySelector(".clip") as HTMLElement,
    );
    expect([clip.paddingTop, clip.marginTop]).toEqual(["6px", "-6px"]);
  });

  it("focuses the chosen option of a radio group in its content", async () => {
    const el = disclosure(`
      <swell-radio aria-label="Delivery" value="express">
        <swell-radio-option value="standard">Standard</swell-radio-option>
        <swell-radio-option value="express">Express</swell-radio-option>
      </swell-radio>`);
    await userEvent.click(triggerButton());
    expect(document.activeElement).toBe(
      el.querySelector('swell-radio-option[value="express"]'),
    );
  });

  it("focuses its content when nothing in it takes the focus", async () => {
    const el = disclosure("<p>Your order ships in a gift box.</p>");
    await userEvent.click(triggerButton());
    expect(el.shadowRoot?.activeElement).toBe(content(el));
  });

  it("expands its rows at the slow duration with the motion easing", async () => {
    configure({
      motion: {
        duration: { slow: "20s" },
        easing: "cubic-bezier(0.1, 0.2, 0.3, 0.4)",
      },
    });
    const el = disclosure();
    await userEvent.click(triggerButton());
    const [expand] = rows(el);
    expect(expand?.effect?.getTiming().duration).toBe(20000);
    expect(getComputedStyle(content(el)).transitionTimingFunction).toContain(
      "cubic-bezier(0.1, 0.2, 0.3, 0.4)",
    );
  });

  it("fades its content in and slides it into place as it opens", async () => {
    configure({ motion: { duration: { slow: "20s" } } });
    const el = disclosure();
    await userEvent.click(triggerButton());
    const transitions = (node: Element) =>
      node
        .getAnimations()
        .map((animation) => (animation as CSSTransition).transitionProperty);
    expect(transitions(content(el))).toContain("opacity");
    expect(
      transitions(el.shadowRoot?.querySelector(".clip") as Element),
    ).toContain("transform");
  });

  it("closes faster than it opens and fades its content out first, so nothing of it lingers", () => {
    configure({
      motion: { duration: { fast: "10s", base: "20s", slow: "30s" } },
    });
    const el = disclosure(FIELD, "open");
    void getComputedStyle(content(el)).gridTemplateRows;
    el.open = false;
    void getComputedStyle(content(el)).gridTemplateRows;
    const timing = (property: string) =>
      (
        content(el)
          .getAnimations()
          .find(
            (animation) =>
              (animation as CSSTransition).transitionProperty === property,
          ) as CSSTransition | undefined
      )?.effect?.getTiming().duration;
    expect(timing("grid-template-rows")).toBe(20000);
    expect(timing("opacity")).toBe(10000);
  });

  it("opens at once under reduced motion", async () => {
    configure({ motion: { duration: { slow: "0ms" } } });
    const el = disclosure();
    await userEvent.click(triggerButton());
    expect(rows(el)).toHaveLength(0);
    expect(content(el).getBoundingClientRect().height).toBeGreaterThan(40);
  });

  it("is open at once, with the focus left alone, when it has open on connect", () => {
    configure({ motion: { duration: { slow: "20s" } } });
    const field = tabFromField();
    const el = disclosure(FIELD, "open");
    expect(rows(el)).toHaveLength(0);
    expect(content(el).getBoundingClientRect().height).toBeGreaterThan(40);
    expect(trigger(el).getBoundingClientRect().width).toBe(0);
    expect(document.activeElement).toBe(field);
  });

  it("opens from script without moving the focus", () => {
    const field = tabFromField();
    const el = disclosure();
    el.open = true;
    expect(getComputedStyle(input(el)).visibility).toBe("visible");
    expect(document.activeElement).toBe(field);
  });

  it("closes when open is removed, brings the trigger back and gives it the focus", async () => {
    configure({
      motion: { duration: { fast: "0ms", base: "0ms", slow: "0ms" } },
    });
    const el = disclosure();
    await userEvent.click(triggerButton());
    expect(document.activeElement).toBe(input(el));
    el.open = false;
    expect(trigger(el).getBoundingClientRect().width).toBeGreaterThan(0);
    expect(document.activeElement).toBe(trigger(el));
    expect(getComputedStyle(input(el)).visibility).toBe("hidden");
  });

  it("brings the trigger back once its content has collapsed, so the block only shrinks", async () => {
    configure({ motion: { duration: { slow: "200ms" } } });
    const el = disclosure(FIELD, "open");
    const open = el.getBoundingClientRect().height;
    el.open = false;
    expect(el.getBoundingClientRect().height).toBeLessThanOrEqual(open);
    expect(getComputedStyle(trigger(el)).opacity).toBe("0");
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(el.matches(":state(closing)")).toBe(false);
    expect(getComputedStyle(trigger(el)).position).toBe("static");
    expect(content(el).getBoundingClientRect().height).toBe(0);
  });

  it("keeps a field's focus ring inside its clip", async () => {
    configure({ motion: { duration: { slow: "0ms" } } });
    const el = disclosure();
    await userEvent.click(triggerButton());
    const clip = (
      el.shadowRoot?.querySelector(".clip") as HTMLElement
    ).getBoundingClientRect();
    const frame = (
      el
        .querySelector("swell-input")
        ?.shadowRoot?.querySelector('[part="frame"]') as HTMLElement
    ).getBoundingClientRect();
    expect(frame.left - clip.left).toBeGreaterThanOrEqual(3);
    expect(clip.right - frame.right).toBeGreaterThanOrEqual(3);
    expect(frame.top - clip.top).toBeGreaterThanOrEqual(3);
    expect(clip.bottom - frame.bottom).toBeGreaterThanOrEqual(3);
  });

  describe("toggle event", () => {
    const tick = () => new Promise((resolve) => setTimeout(resolve));
    /** The `toggle` events `el` fires, as `old→new`, each checked to be a `ToggleEvent` that neither bubbles nor cancels. */
    const toggles = (el: Element) => {
      const states: string[] = [];
      el.addEventListener("toggle", (event) => {
        expect(event).toBeInstanceOf(ToggleEvent);
        expect(event.bubbles || event.cancelable).toBe(false);
        const { oldState, newState } = event as ToggleEvent;
        states.push(`${oldState}→${newState}`);
      });
      return states;
    };

    it("fires toggle as its trigger opens it and, with toggle, closes it", async () => {
      const el = disclosure(FIELD, "toggle");
      const states = toggles(el);
      await userEvent.click(triggerButton());
      await tick();
      await userEvent.click(triggerButton());
      await tick();
      expect(states).toEqual(["closed→open", "open→closed"]);
    });

    it("fires toggle when script changes open, once for the changes of one task", async () => {
      const el = disclosure();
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
  });

  describe("toggle", () => {
    const tick = () => new Promise((resolve) => setTimeout(resolve));

    it("keeps its trigger, which tells whether it is open and closes it too, with the focus left on it", async () => {
      const el = disclosure(FIELD, "toggle");
      expect(trigger(el).getAttribute("aria-expanded")).toBe("false");
      trigger(el).focus();
      await userEvent.keyboard("{Enter}");
      await tick();
      expect(el.open).toBe(true);
      expect(trigger(el).getAttribute("aria-expanded")).toBe("true");
      expect(trigger(el).checkVisibility()).toBe(true);
      expect(document.activeElement).toBe(trigger(el));
      await userEvent.click(triggerButton());
      await tick();
      expect(el.open).toBe(false);
      expect(trigger(el).getAttribute("aria-expanded")).toBe("false");
      expect(document.activeElement).toBe(trigger(el));
    });

    it("stays as it is when the host cancels the press", async () => {
      const el = disclosure(FIELD, "toggle open");
      trigger(el).addEventListener("click", (event) => event.preventDefault());
      await userEvent.click(triggerButton());
      await tick();
      expect(el.open).toBe(true);
    });

    it("gives the focus back to its trigger when it closes with the focus inside", () => {
      const el = disclosure(FIELD, "toggle open");
      input(el).focus();
      el.open = false;
      expect(document.activeElement).toBe(trigger(el));
    });

    it("tells the state from script and drops aria-expanded without toggle", () => {
      const el = disclosure(FIELD, "toggle");
      el.open = true;
      expect(trigger(el).getAttribute("aria-expanded")).toBe("true");
      el.removeAttribute("toggle");
      expect(trigger(el).hasAttribute("aria-expanded")).toBe(false);
      expect(disclosure().querySelector("[aria-expanded]")).toBeNull();
    });
  });
});
