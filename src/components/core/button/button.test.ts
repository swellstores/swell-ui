import { afterEach, describe, expect, it, vi } from "vitest";
import { page, server, userEvent } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import {
  emulatesForcedColors,
  inForcedColors,
  mount,
  mountZoomed,
  probe,
  snapsBorders,
  tabFromField,
} from "../../../testing/probe.ts";
import "../input/input.ts";
import { SwellButton } from "./button.ts";

const ICON = (slot: string) =>
  `<svg slot="${slot}" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M5 12h14"/></svg>`;
const icon = (el: Element, slot: string) =>
  el.querySelector(`[slot="${slot}"]`) as SVGElement;
const spinner = (el: Element) =>
  el.shadowRoot?.querySelector(".spinner") as HTMLElement;
const check = (el: Element) =>
  el.shadowRoot?.querySelector(".check") as SVGElement;

const ACCENT = "rgb(58, 102, 245)";
const TRANSPARENT = "rgba(0, 0, 0, 0)";

/** Waits one task: the button runs its form action after the click finishes dispatching. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => {
  document.body.replaceChildren();
  document.body.style.height = "";
  window.scrollTo(0, 0);
  configure({});
});

describe("swell-button", () => {
  it("is a button named by its content", async () => {
    mount("<swell-button>Continue</swell-button>");
    await expect
      .element(page.getByRole("button", { name: "Continue" }))
      .toBeVisible();
  });

  it("takes focus with Tab", async () => {
    tabFromField();
    const el = mount("<swell-button>Continue</swell-button>");
    await userEvent.tab();
    expect(document.activeElement).toBe(el);
  });

  it("clicks once on Enter", async () => {
    const el = mount("<swell-button>Continue</swell-button>");
    const click = vi.fn();
    el.addEventListener("click", click);
    el.focus();
    await userEvent.keyboard("{Enter}");
    expect(click).toHaveBeenCalledTimes(1);
  });

  it("clicks once on Space and cancels the page's scroll", async () => {
    const el = mount("<swell-button>Continue</swell-button>");
    const click = vi.fn();
    el.addEventListener("click", click);
    let prevented = false;
    const read = (event: KeyboardEvent) => (prevented = event.defaultPrevented);
    document.addEventListener("keydown", read);
    el.focus();
    await userEvent.keyboard(" ");
    document.removeEventListener("keydown", read);
    expect(click).toHaveBeenCalledTimes(1);
    expect(prevented).toBe(true);
  });

  describe("icons", () => {
    it.each([
      ["xsmall", "16px"],
      ["xlarge", "22px"],
    ])("sizes its icons by its text at size %s: %s", (size, width) => {
      const el = mount(
        `<swell-button size="${size}">Pay${ICON("start")}</swell-button>`,
      );
      expect(getComputedStyle(icon(el, "start")).width).toBe(width);
    });

    it("sizes start and end icons to 18px", () => {
      const el = mount(
        `<swell-button>${ICON("start")}Pay${ICON("end")}</swell-button>`,
      );
      for (const slot of ["start", "end"]) {
        const box = icon(el, slot).getBoundingClientRect();
        expect([box.width, box.height]).toEqual([18, 18]);
      }
    });

    it("keeps the end icon of a button that opens something in place on hover", async () => {
      const el = mount(
        `<swell-button aria-expanded="false">Language${ICON("end")}</swell-button>`,
      );
      await userEvent.hover(el);
      for (const animation of icon(el, "end").getAnimations())
        animation.finish();
      expect(getComputedStyle(icon(el, "end")).transform).toBe("none");
    });

    it("keeps the end icon of a disabled button in place on hover, in RTL too", async () => {
      for (const dir of ["ltr", "rtl"]) {
        const el = mount(
          `<div dir="${dir}"><swell-button disabled>Continue${ICON("end")}</swell-button></div>`,
        ).firstElementChild as HTMLElement;
        await userEvent.hover(el, { force: true });
        for (const animation of icon(el, "end").getAnimations())
          animation.finish();
        expect(getComputedStyle(icon(el, "end")).transform, dir).toBe("none");
      }
    });

    it("nudges the end icon 4px toward the end on hover", async () => {
      const ltr = mount(`<swell-button>Continue${ICON("end")}</swell-button>`);
      const rtl = mount(
        `<div dir="rtl"><swell-button>Continue${ICON("end")}</swell-button></div>`,
      ).firstElementChild as HTMLElement;
      for (const [el, shift] of [
        [ltr, 4],
        [rtl, -4],
      ] as const) {
        await userEvent.hover(el);
        for (const animation of icon(el, "end").getAnimations())
          animation.finish();
        expect(
          new DOMMatrix(getComputedStyle(icon(el, "end")).transform).e,
        ).toBe(shift);
        await userEvent.unhover(el);
      }
    });
  });

  describe("loading", () => {
    it("sweeps over the whole plain button, its border's room too", () => {
      const el = mount(
        '<swell-button appearance="plain" loading>Processing</swell-button>',
      );
      const sweep = el.shadowRoot?.querySelector(".sweep") as Element;
      for (const animation of sweep.getAnimations()) animation.finish();
      const outer = el.getBoundingClientRect();
      const inner = sweep.getBoundingClientRect();
      expect([inner.left, inner.top, inner.right, inner.bottom]).toEqual([
        outer.left,
        outer.top,
        outer.right,
        outer.bottom,
      ]);
    });

    it.skipIf(!emulatesForcedColors)(
      "keeps the gap of its spinner in forced colors, so the turn shows",
      () =>
        inForcedColors(() => {
          const el = mount("<swell-button loading>Processing</swell-button>");
          const style = getComputedStyle(spinner(el));
          expect(style.borderInlineEndColor).not.toBe(style.borderTopColor);
        }),
    );

    it("ignores clicks, Enter and Space while loading", async () => {
      const el = mount<SwellButton>("<swell-button loading>Pay</swell-button>");
      expect(el.loading).toBe(true);
      const click = vi.fn();
      el.addEventListener("click", click);
      el.click();
      el.focus();
      await userEvent.keyboard("{Enter}");
      await userEvent.keyboard(" ");
      expect(click).not.toHaveBeenCalled();
    });

    it("submits nothing when Enter is pressed in a field of its form", async () => {
      const form = mount<HTMLFormElement>(
        '<form><swell-input label="Email"></swell-input><swell-button loading>Pay</swell-button></form>',
      );
      const submit = vi.fn((event: Event) => event.preventDefault());
      form.addEventListener("submit", submit);
      (form.querySelector("input") as HTMLInputElement).focus();
      await userEvent.keyboard("{Enter}");
      await settle();
      expect(submit).not.toHaveBeenCalled();
    });

    it("stays focusable and busy while loading", () => {
      const el = mount<SwellButton>("<swell-button>Pay</swell-button>");
      el.focus();
      el.loading = true;
      expect(el.hasAttribute("loading")).toBe(true);
      expect(document.activeElement).toBe(el);
      expect(el.tabIndex).toBe(0);
      expect(el.getAttribute("aria-busy")).toBe("true");
      el.loading = false;
      expect(el.hasAttribute("aria-busy")).toBe(false);
    });

    it("shows the spinner in place of start and hides end", () => {
      const el = mount(
        `<swell-button loading>${ICON("start")}Pay${ICON("end")}</swell-button>`,
      );
      const box = spinner(el).getBoundingClientRect();
      expect([box.width, box.height]).toEqual([16, 16]);
      expect(icon(el, "start").getBoundingClientRect().width).toBe(0);
      expect(icon(el, "end").getBoundingClientRect().width).toBe(0);
    });

    it.each([
      ["xsmall", 14, 18],
      ["medium", 16, 20],
      ["xlarge", 20, 24],
    ])(
      "draws the spinner and the success check from the text of size %s: %spx and %spx",
      (size, ring, tick) => {
        const loading = mount(
          `<swell-button size="${size}" loading>Pay</swell-button>`,
        );
        expect(spinner(loading).getBoundingClientRect().width).toBe(ring);
        const paid = mount(
          `<swell-button size="${size}" success>Paid</swell-button>`,
        );
        expect(check(paid).getBoundingClientRect().width).toBe(tick);
      },
    );

    it("keeps the spinner visible with motion off, and doesn't fade", () => {
      configure({
        motion: { duration: { fast: "0ms", base: "0ms", slow: "0ms" } },
      });
      const el = mount("<swell-button loading>Pay</swell-button>");
      expect(spinner(el).getBoundingClientRect().width).toBe(16);
      expect(getComputedStyle(el).opacity).toBe("1");
    });

    it("sweeps its fill over the border of a filled button", () => {
      const el = mount("<swell-button loading>Pay</swell-button>");
      const sweep = el.shadowRoot?.querySelector(".sweep") as HTMLElement;
      for (const animation of sweep.getAnimations()) animation.finish();
      const fill = sweep.getBoundingClientRect();
      const box = el.getBoundingClientRect();
      expect([fill.width, fill.height]).toEqual([box.width, box.height]);
    });

    it("hides the spinner when not loading", () => {
      const el = mount("<swell-button>Pay</swell-button>");
      expect(getComputedStyle(spinner(el)).display).toBe("none");
    });
  });

  describe("success", () => {
    it("ignores clicks, Enter and Space and submits no form", async () => {
      const form = mount<HTMLFormElement>(
        "<form><swell-button success>Paid</swell-button></form>",
      );
      const el = form.querySelector("swell-button") as SwellButton;
      expect(el.success).toBe(true);
      const click = vi.fn();
      const submit = vi.fn((event: Event) => event.preventDefault());
      el.addEventListener("click", click);
      form.addEventListener("submit", submit);
      el.click();
      el.focus();
      await userEvent.keyboard("{Enter}");
      await userEvent.keyboard(" ");
      await settle();
      expect(click).not.toHaveBeenCalled();
      expect(submit).not.toHaveBeenCalled();
    });

    it("keeps its focus and tab stop, and is inactive for screen readers", () => {
      const el = mount<SwellButton>("<swell-button>Pay</swell-button>");
      el.focus();
      el.success = true;
      expect(el.hasAttribute("success")).toBe(true);
      expect(document.activeElement).toBe(el);
      expect(el.tabIndex).toBe(0);
      expect(el.getAttribute("aria-disabled")).toBe("true");
      el.success = false;
      expect(el.hasAttribute("aria-disabled")).toBe(false);
    });

    it("stays inactive after success while disabled", () => {
      const el = mount<SwellButton>(
        "<swell-button disabled success>Pay</swell-button>",
      );
      el.success = false;
      expect(el.getAttribute("aria-disabled")).toBe("true");
      expect(el.hasAttribute("tabindex")).toBe(false);
    });

    it.each([
      "",
      'variant="secondary" appearance="outline"',
      'appearance="plain"',
    ])(
      "fills itself with the success color and doesn't fade: %s",
      (attributes) => {
        const el = mount(
          `<swell-button ${attributes} success>Paid</swell-button>`,
        );
        const style = getComputedStyle(el);
        const success = probe("var(--swell-color-success)");
        expect(style.backgroundColor).toBe(success);
        expect(style.borderTopColor).toBe(success);
        expect(style.color).toBe(probe("var(--swell-color-background)"));
        expect(style.opacity).toBe("1");
      },
    );

    it("isn't busy while successful, even with loading", () => {
      const el = mount<SwellButton>(
        "<swell-button loading success>Paid</swell-button>",
      );
      expect(el.hasAttribute("aria-busy")).toBe(false);
      el.success = false;
      expect(el.getAttribute("aria-busy")).toBe("true");
    });

    it("keeps the success fill of a plain button on hover", async () => {
      const el = mount(
        '<swell-button appearance="plain" success>Paid</swell-button>',
      );
      await userEvent.hover(el);
      for (const animation of el.getAnimations()) animation.finish();
      expect(getComputedStyle(el).backgroundColor).toBe(
        probe("var(--swell-color-success)"),
      );
    });

    it("doesn't lift on hover", async () => {
      const el = mount("<swell-button success>Paid</swell-button>");
      await userEvent.hover(el);
      for (const animation of el.getAnimations()) animation.finish();
      expect(getComputedStyle(el).transform).toBe("none");
    });

    it("shows a 20px check in place of its icons, also while loading", () => {
      const el = mount(
        `<swell-button success loading>${ICON("start")}Paid${ICON("end")}</swell-button>`,
      );
      const box = check(el).getBoundingClientRect();
      expect([box.width, box.height]).toEqual([20, 20]);
      expect(getComputedStyle(spinner(el)).display).toBe("none");
      expect(icon(el, "start").getBoundingClientRect().width).toBe(0);
      expect(icon(el, "end").getBoundingClientRect().width).toBe(0);
    });

    it("hides the check without success", () => {
      const el = mount("<swell-button>Pay</swell-button>");
      expect(getComputedStyle(check(el)).display).toBe("none");
    });

    it("draws the check in over the slow duration", () => {
      configure({ motion: { duration: { slow: "20s" } } });
      const el = mount("<swell-button success>Paid</swell-button>");
      const path = check(el).querySelector("path") as SVGPathElement;
      const [draw] = path.getAnimations();
      expect(draw?.effect?.getTiming().duration).toBe(20000);
    });

    it("shows the check drawn with motion off", () => {
      configure({ motion: { duration: { slow: "0ms" } } });
      const el = mount("<swell-button success>Paid</swell-button>");
      const path = check(el).querySelector("path") as SVGPathElement;
      expect(parseFloat(getComputedStyle(path).strokeDashoffset)).toBe(0);
    });
  });

  describe("shake", () => {
    /** The animations the button runs from script, without its CSS transitions. */
    const shakes = (el: Element) =>
      el
        .getAnimations()
        .filter(
          (animation) =>
            !(animation instanceof CSSTransition) &&
            !(animation instanceof CSSAnimation),
        );

    it("shakes with the field's keyframes at the slow duration and easing", () => {
      configure({
        motion: {
          duration: { slow: "20s" },
          easing: "cubic-bezier(0.1, 0.2, 0.3, 0.4)",
        },
      });
      const el = mount<SwellButton>("<swell-button>Pay</swell-button>");
      el.shake();
      const [animation] = shakes(el);
      const effect = animation?.effect as KeyframeEffect | undefined;
      const shifts = (effect?.getKeyframes() ?? []).map((frame) => [
        frame.offset,
        new DOMMatrix(String(frame.transform)).e,
      ]);
      expect(shifts).toEqual([
        [0.1, -1],
        [0.2, 2],
        [0.3, -5],
        [0.4, 5],
        [0.5, -5],
        [0.6, 5],
        [0.7, -5],
        [0.8, 2],
        [0.9, -1],
      ]);
      expect(effect?.getTiming().duration).toBe(20000);
      expect(effect?.getTiming().easing).toBe(
        "cubic-bezier(0.1, 0.2, 0.3, 0.4)",
      );
    });

    it("starts again on each call", () => {
      configure({ motion: { duration: { slow: "20s" } } });
      const el = mount<SwellButton>("<swell-button>Pay</swell-button>");
      el.shake();
      const first = shakes(el)[0];
      el.shake();
      expect(shakes(el)).toHaveLength(1);
      expect(shakes(el)[0]).not.toBe(first);
    });

    it("stays still under reduced motion", () => {
      configure({ motion: { duration: { slow: "0ms" } } });
      const el = mount<SwellButton>("<swell-button>Pay</swell-button>");
      el.shake();
      expect(shakes(el)).toHaveLength(0);
    });
  });

  describe("disabled", () => {
    it("leaves the tab order and blocks clicks", async () => {
      // WebKit's Tab skips native buttons, as Safari does, so inputs surround the button.
      const first = mount('<input aria-label="Before">');
      mount("<swell-button disabled>Continue</swell-button>");
      const last = mount('<input aria-label="After">');
      const el = document.querySelector("swell-button") as SwellButton;
      const click = vi.fn();
      el.addEventListener("click", click);
      first.focus();
      await userEvent.tab();
      expect(document.activeElement).toBe(last);
      expect(el.getAttribute("aria-disabled")).toBe("true");
      el.click();
      expect(click).not.toHaveBeenCalled();
    });

    it("follows a disabled fieldset", async () => {
      const form = mount<HTMLFormElement>(
        "<form><fieldset disabled><swell-button>Pay</swell-button></fieldset></form>",
      );
      const submit = vi.fn((event: Event) => event.preventDefault());
      form.addEventListener("submit", submit);
      const el = form.querySelector("swell-button") as SwellButton;
      expect(el.getAttribute("aria-disabled")).toBe("true");
      el.click();
      await settle();
      expect(submit).not.toHaveBeenCalled();
    });

    it("leaves the tab order when a clone is disabled", () => {
      const clone = mount("<swell-button>Pay</swell-button>").cloneNode(
        true,
      ) as SwellButton;
      document.body.append(clone);
      clone.disabled = true;
      expect(clone.hasAttribute("tabindex")).toBe(false);
    });

    it("keeps the host's own tabindex across disable and enable", () => {
      const el = mount<SwellButton>(
        '<swell-button tabindex="-1">Pay</swell-button>',
      );
      el.disabled = true;
      el.disabled = false;
      expect(el.getAttribute("tabindex")).toBe("-1");
    });

    it("keeps a property set before the element was defined", () => {
      const el = document.createElement("swell-button-later") as SwellButton;
      el.disabled = true;
      document.body.append(el);
      customElements.define("swell-button-later", class extends SwellButton {});
      expect(el.getAttribute("aria-disabled")).toBe("true");
    });
  });

  describe("in a form", () => {
    function form(html: string) {
      const element = mount<HTMLFormElement>(
        `<form><input name="code" value="A1">${html}</form>`,
      );
      const submit = vi.fn((event: Event) => event.preventDefault());
      element.addEventListener("submit", submit);
      return {
        element,
        submit,
        button: element.querySelector("swell-button") as SwellButton,
      };
    }

    it("submits the form", async () => {
      const { submit, button } = form("<swell-button>Pay</swell-button>");
      button.click();
      await settle();
      expect(submit).toHaveBeenCalledTimes(1);
    });

    it("leaves the form alone with type button", async () => {
      const { submit, button } = form(
        '<swell-button type="button">Edit</swell-button>',
      );
      button.click();
      await settle();
      expect(submit).not.toHaveBeenCalled();
    });

    it("resets the form with type reset", async () => {
      const { element, button } = form(
        '<swell-button type="reset">Reset</swell-button>',
      );
      const input = element.querySelector("input") as HTMLInputElement;
      input.value = "B2";
      button.click();
      await settle();
      expect(input.value).toBe("A1");
    });

    it("leaves the form alone when a click listener cancels the click", async () => {
      const { submit, button } = form("<swell-button>Pay</swell-button>");
      button.addEventListener("click", (event) => event.preventDefault());
      button.click();
      await settle();
      expect(submit).not.toHaveBeenCalled();
    });

    it("leaves the form alone when a listener on the form cancels the click", async () => {
      const { element, button } = form(
        '<swell-button type="reset">Reset</swell-button>',
      );
      const input = element.querySelector("input") as HTMLInputElement;
      input.value = "B2";
      element.addEventListener("click", (event) => event.preventDefault());
      button.click();
      await settle();
      expect(input.value).toBe("B2");
    });
  });

  describe("look", () => {
    it("gives a filled button a shadow and an outline one none", () => {
      expect(
        getComputedStyle(mount("<swell-button>Pay</swell-button>")).boxShadow,
      ).not.toBe("none");
      expect(
        getComputedStyle(
          mount('<swell-button appearance="outline">Edit</swell-button>'),
        ).boxShadow,
      ).toBe("none");
    });

    it("colors the shadow of a filled button from its variant", () => {
      configure({
        color: { secondary: { shadow: "#445566" } },
        components: { button: { color: { shadow: "#112233" } } },
      });
      expect(
        getComputedStyle(mount("<swell-button>Pay</swell-button>")).boxShadow,
      ).toContain("rgb(17, 34, 51)");
      expect(
        getComputedStyle(
          mount(
            '<swell-button variant="secondary" appearance="filled">Edit</swell-button>',
          ),
        ).boxShadow,
      ).toContain("rgb(68, 85, 102)");
    });

    it("fills a primary button with the accent", () => {
      const el = mount("<swell-button>Pay</swell-button>");
      expect(el.matches(":state(filled)")).toBe(true);
      expect(getComputedStyle(el).backgroundColor).toBe(ACCENT);
    });

    it("draws a secondary button with an outline, in the quiet text color", () => {
      const el = mount('<swell-button variant="secondary">Edit</swell-button>');
      expect(el.matches(":state(outline)")).toBe(true);
      expect(getComputedStyle(el).backgroundColor).toBe(TRANSPARENT);
      expect(getComputedStyle(el).borderTopColor).toBe(
        probe("var(--swell-color-border)", "border-top-color"),
      );
      expect(getComputedStyle(el).color).toBe(
        probe("var(--swell-color-secondary-foreground)", "color"),
      );
    });

    it("fills a secondary button from the secondary palette", () => {
      const el = mount(
        '<swell-button variant="secondary" appearance="filled">Edit</swell-button>',
      );
      expect(getComputedStyle(el).backgroundColor).toBe(
        probe("var(--swell-color-secondary-background)"),
      );
      expect(getComputedStyle(el).color).toBe(
        probe("var(--swell-color-secondary-foreground)", "color"),
      );
    });

    it("draws a plain button without a border", () => {
      const el = mount(
        '<swell-button appearance="plain">Cancel</swell-button>',
      );
      expect(getComputedStyle(el).borderTopColor).toBe(TRANSPARENT);
      expect(getComputedStyle(el).color).toBe(ACCENT);
    });

    it("takes the height of the control of its size", () => {
      const el = mount('<swell-button size="small">Apply</swell-button>');
      expect(getComputedStyle(el).height).toBe("40px");
      configure({ control: { small: { height: "36px" } } });
      expect(getComputedStyle(el).height).toBe("36px");
      expect(
        getComputedStyle(mount("<swell-button>Pay</swell-button>")).height,
      ).toBe("48px");
    });

    it.each([
      ["xsmall", "32px", "12px"],
      ["small", "40px", "13px"],
      ["medium", "48px", "14px"],
      ["large", "56px", "16px"],
      ["xlarge", "64px", "18px"],
    ])(
      "takes the control scale at size %s: %s high, %s text",
      (size, height, text) => {
        const style = getComputedStyle(
          mount(`<swell-button size="${size}">Sign in</swell-button>`),
        );
        expect(style.height).toBe(height);
        expect(style.fontSize).toBe(text);
      },
    );

    it("takes its smallest and largest steps from the control scale", () => {
      configure({
        control: {
          xsmall: { height: "30px" },
          xlarge: { height: "70px" },
        },
      });
      expect(
        getComputedStyle(
          mount('<swell-button size="xsmall">Pay</swell-button>'),
        ).height,
      ).toBe("30px");
      expect(
        getComputedStyle(
          mount('<swell-button size="xlarge">Pay</swell-button>'),
        ).height,
      ).toBe("70px");
    });

    it("shares its height with a field of the same size", () => {
      for (const size of ["xsmall", "xlarge"]) {
        const button = mount(`<swell-button size="${size}">Pay</swell-button>`);
        const field = mount(
          `<swell-input size="${size}" label="Email"></swell-input>`,
        );
        const frame = field.shadowRoot?.querySelector(
          '[part="frame"]',
        ) as HTMLElement;
        expect(getComputedStyle(frame).height).toBe(
          getComputedStyle(button).height,
        );
      }
    });

    it.each([
      ["xsmall", "12px", "6px"],
      ["small", "16px", "7px"],
      ["medium", "20px", "8px"],
      ["large", "24px", "10px"],
      ["xlarge", "28px", "12px"],
    ])("takes its padding and gap from its size: %s", (size, padding, gap) => {
      const style = getComputedStyle(
        mount(`<swell-button size="${size}">Pay</swell-button>`),
      );
      expect([style.paddingInlineStart, style.paddingInlineEnd]).toEqual([
        padding,
        padding,
      ]);
      expect(style.columnGap).toBe(gap);
    });

    describe("pill", () => {
      const corners = (style: CSSStyleDeclaration) => [
        style.borderStartStartRadius,
        style.borderStartEndRadius,
        style.borderEndStartRadius,
        style.borderEndEndRadius,
      ];

      it.each(["xsmall", "xlarge"])(
        "rounds its corners fully in every variant and appearance, whatever the host's corner radius: %s",
        (size) => {
          configure({ components: { button: { border: { radius: "10px" } } } });
          for (const variant of ["primary", "secondary"])
            for (const appearance of ["filled", "outline", "plain"]) {
              const el = mount(
                `<swell-button shape="pill" size="${size}" variant="${variant}" appearance="${appearance}">Add</swell-button>`,
              );
              expect(corners(getComputedStyle(el))).toEqual(
                Array(4).fill("999px"),
              );
              el.remove();
            }
        },
      );

      it("keeps the host's corner radius without the attribute", () => {
        configure({ components: { button: { border: { radius: "10px" } } } });
        expect(
          corners(getComputedStyle(mount("<swell-button>Add</swell-button>"))),
        ).toEqual(Array(4).fill("10px"));
      });

      it("pads its sides and its icon by its size, as every button", () => {
        const el = mount(
          `<swell-button shape="pill" size="xsmall">${ICON("start")}Add</swell-button>`,
        );
        const style = getComputedStyle(el);
        expect([
          style.paddingInlineStart,
          style.paddingInlineEnd,
          style.columnGap,
        ]).toEqual(["12px", "12px", "6px"]);
        expect(icon(el, "start").getBoundingClientRect().width).toBe(16);
      });
    });

    it("tracks large labels tighter", () => {
      const spacing = (size: string) =>
        parseFloat(
          getComputedStyle(
            mount(`<swell-button size="${size}">Pay</swell-button>`),
          ).letterSpacing,
        ) || 0;
      expect(spacing("small")).toBe(0);
      expect(spacing("medium")).toBe(0);
      expect(spacing("large")).toBeCloseTo(-0.16, 2);
      expect(spacing("xlarge")).toBeCloseTo(-0.18, 2);
    });

    it("follows a configured button tracking", () => {
      configure({ components: { button: { font: { tracking: 0.02 } } } });
      const el = mount("<swell-button>Pay</swell-button>");
      expect(parseFloat(getComputedStyle(el).letterSpacing)).toBeCloseTo(
        0.28,
        2,
      );
    });

    it.skipIf(snapsBorders)("draws the outline border 1.5px wide", () => {
      const el = mountZoomed(
        '<swell-button appearance="outline">Edit</swell-button>',
      );
      expect(getComputedStyle(el).borderTopWidth).toBe("1.5px");
    });

    it("doesn't fill an outline button on hover", async () => {
      const el = mount(
        '<swell-button appearance="outline">Edit</swell-button>',
      );
      await userEvent.hover(el);
      for (const animation of el.getAnimations()) animation.finish();
      expect(getComputedStyle(el).backgroundColor).toBe("rgba(0, 0, 0, 0)");
    });

    it("fills a plain button with the quiet fill on hover", async () => {
      const el = mount('<swell-button appearance="plain">Edit</swell-button>');
      await userEvent.hover(el);
      for (const animation of el.getAnimations()) animation.finish();
      expect(getComputedStyle(el).backgroundColor).toBe(
        probe("var(--swell-color-secondary-background)"),
      );
    });

    it("doesn't fill a disabled plain button on hover", async () => {
      const el = mount(
        '<swell-button appearance="plain" disabled>Edit</swell-button>',
      );
      await userEvent.hover(el, { force: true });
      for (const animation of el.getAnimations()) animation.finish();
      expect(getComputedStyle(el).backgroundColor).toBe("rgba(0, 0, 0, 0)");
    });

    it("rests and lifts with the prototype's shadows", async () => {
      const el = mount("<swell-button>Pay</swell-button>");
      const finish = () => {
        for (const animation of el.getAnimations()) animation.finish();
      };
      const offsets = () =>
        (getComputedStyle(el).boxShadow.match(/-?\d+(\.\d+)?px/g) ?? []).map(
          parseFloat,
        );
      expect(offsets()).toEqual([0, 12, 24, -16]);
      await userEvent.hover(el);
      finish();
      expect(offsets()).toEqual([0, 16, 30, -16]);
      expect(getComputedStyle(el).transform).toBe("matrix(1, 0, 0, 1, 0, -1)");
    });

    it("shows the focus outline from the focus tokens", async () => {
      tabFromField();
      const el = mount("<swell-button>Pay</swell-button>");
      await userEvent.tab();
      expect(getComputedStyle(el).outlineWidth).toBe("2px");
      expect(getComputedStyle(el).outlineColor).toBe(ACCENT);
    });
  });

  describe("with href", () => {
    const anchor = (el: Element) =>
      el.shadowRoot?.querySelector("a") as HTMLAnchorElement;
    // WebKit's Tab skips links by default, as Safari does.
    const tabReachesLinks = server.browser !== "webkit";

    afterEach(() => {
      history.replaceState(null, "", location.pathname + location.search);
    });

    it("is a link named by its content, with its href, target and rel", async () => {
      const el = mount(
        '<swell-button href="/account" target="_blank" rel="noopener">My account</swell-button>',
      );
      await expect
        .element(page.getByRole("link", { name: "My account" }))
        .toHaveAttribute("href", "/account");
      await expect.element(page.getByRole("button")).not.toBeInTheDocument();
      expect([anchor(el).target, anchor(el).rel]).toEqual([
        "_blank",
        "noopener",
      ]);
      expect(el.hasAttribute("tabindex")).toBe(false);
    });

    it.skipIf(!tabReachesLinks)(
      "takes the focus with Tab on its anchor",
      async () => {
        tabFromField();
        const el = mount(
          '<swell-button href="/account">My account</swell-button>',
        );
        await userEvent.tab();
        expect(el.shadowRoot?.activeElement).toBe(anchor(el));
      },
    );

    it("follows its href on Enter and on a click, and never submits its form", async () => {
      const form = mount<HTMLFormElement>(
        '<form><swell-button href="#account">My account</swell-button></form>',
      );
      const submit = vi.fn((event: Event) => event.preventDefault());
      form.addEventListener("submit", submit);
      const el = form.querySelector("swell-button") as SwellButton;
      el.focus();
      expect(el.shadowRoot?.activeElement).toBe(anchor(el));
      await userEvent.keyboard("{Enter}");
      expect(location.hash).toBe("#account");
      history.replaceState(null, "", location.pathname);
      await userEvent.click(page.getByRole("link", { name: "My account" }));
      expect(location.hash).toBe("#account");
      await settle();
      expect(submit).not.toHaveBeenCalled();
    });

    it("looks like the button, and its anchor covers it inside the border", () => {
      const button = mount("<swell-button>My account</swell-button>");
      const link = mount(
        '<swell-button href="/account">My account</swell-button>',
      );
      const style = getComputedStyle(link);
      expect(style.backgroundColor).toBe(
        getComputedStyle(button).backgroundColor,
      );
      expect(link.getBoundingClientRect().height).toBe(48);
      const outer = link.getBoundingClientRect();
      const inner = anchor(link).getBoundingClientRect();
      expect(Math.abs(inner.width - (outer.width - 2))).toBeLessThanOrEqual(
        0.5,
      );
      expect(Math.abs(inner.height - (outer.height - 2))).toBeLessThanOrEqual(
        0.5,
      );
      expect(getComputedStyle(anchor(link)).paddingInlineStart).toBe("20px");
      expect(
        Math.abs(outer.width - button.getBoundingClientRect().width),
      ).toBeLessThanOrEqual(0.5);
      expect(getComputedStyle(anchor(link)).textDecorationLine).toBe("none");
      expect(getComputedStyle(anchor(link)).color).toBe(style.color);
    });

    it.skipIf(!tabReachesLinks)(
      "shows the focus outline from the focus tokens",
      async () => {
        tabFromField();
        const el = mount(
          '<swell-button href="/account">My account</swell-button>',
        );
        await userEvent.tab();
        expect(getComputedStyle(anchor(el)).outlineWidth).toBe("2px");
        expect(getComputedStyle(anchor(el)).outlineColor).toBe(ACCENT);
      },
    );

    it("names its anchor with its own aria-label, as a link of an icon alone needs", async () => {
      const el = mount(
        `<swell-button href="/cart" aria-label="Cart">${ICON("start")}</swell-button>`,
      );
      await expect
        .element(page.getByRole("link", { name: "Cart" }))
        .toBeInTheDocument();
      el.removeAttribute("aria-label");
      expect(anchor(el).hasAttribute("aria-label")).toBe(false);
    });

    it("leaves loading to the button without href: it follows the link and shows no spinner", async () => {
      const el = mount(
        '<swell-button href="#account" loading>My account</swell-button>',
      );
      expect(el.hasAttribute("aria-busy")).toBe(false);
      expect(getComputedStyle(spinner(el)).display).toBe("none");
      await userEvent.click(page.getByRole("link", { name: "My account" }));
      expect(location.hash).toBe("#account");
    });

    it("turns back into the button as its href goes, keeping its content and the focus", async () => {
      const el = mount(
        `<swell-button href="/account">${ICON("start")}My account</swell-button>`,
      );
      el.focus();
      el.removeAttribute("href");
      expect(anchor(el)).toBeNull();
      expect(document.activeElement).toBe(el);
      expect([el.getAttribute("role"), el.getAttribute("tabindex")]).toEqual([
        "button",
        "0",
      ]);
      expect(
        (
          el.shadowRoot?.querySelector('slot[name="start"]') as HTMLSlotElement
        ).assignedElements(),
      ).toEqual([icon(el, "start")]);
      el.setAttribute("href", "/account");
      expect(el.hasAttribute("role")).toBe(false);
      expect(el.shadowRoot?.activeElement).toBe(anchor(el));
      await expect
        .element(page.getByRole("link", { name: "My account" }))
        .toBeInTheDocument();
    });
  });
});
