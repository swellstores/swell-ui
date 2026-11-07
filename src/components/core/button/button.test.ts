import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import {
  mount,
  mountZoomed,
  probe,
  snapsBorders,
  tabFromField,
} from "../../../testing/probe.ts";
import { SwellButton } from "./button.ts";

const ACCENT = "rgb(58, 102, 245)";
const FOREGROUND = "rgb(14, 17, 23)";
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

  it("clicks once on Space without scrolling the page", async () => {
    document.body.style.height = "5000px";
    const el = mount("<swell-button>Continue</swell-button>");
    const click = vi.fn();
    el.addEventListener("click", click);
    el.focus({ preventScroll: true });
    const before = window.scrollY;
    await userEvent.keyboard(" ");
    expect(click).toHaveBeenCalledTimes(1);
    expect(window.scrollY).toBe(before);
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

    it("fills a primary button with the accent", () => {
      const el = mount("<swell-button>Pay</swell-button>");
      expect(el.matches(":state(filled)")).toBe(true);
      expect(getComputedStyle(el).backgroundColor).toBe(ACCENT);
    });

    it("draws a secondary button with an outline", () => {
      const el = mount('<swell-button variant="secondary">Edit</swell-button>');
      expect(el.matches(":state(outline)")).toBe(true);
      expect(getComputedStyle(el).backgroundColor).toBe(TRANSPARENT);
      expect(getComputedStyle(el).borderTopColor).toBe(
        probe("var(--swell-color-border)", "border-top-color"),
      );
      expect(getComputedStyle(el).color).toBe(FOREGROUND);
    });

    it("fills a secondary button with the quiet background", () => {
      const el = mount(
        '<swell-button variant="secondary" appearance="filled">Edit</swell-button>',
      );
      expect(getComputedStyle(el).backgroundColor).toBe(
        probe("var(--swell-color-secondary-background)"),
      );
      expect(getComputedStyle(el).color).toBe(FOREGROUND);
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
      configure({ control: { size: { small: { height: "36px" } } } });
      expect(getComputedStyle(el).height).toBe("36px");
      expect(
        getComputedStyle(mount("<swell-button>Pay</swell-button>")).height,
      ).toBe("48px");
    });

    it.each([
      ["small", "16px", "8px"],
      ["medium", "20px", "8px"],
      ["large", "22px", "10px"],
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

    it("doesn't tint an outline button on hover", async () => {
      const el = mount(
        '<swell-button appearance="outline">Edit</swell-button>',
      );
      await userEvent.hover(el);
      expect(getComputedStyle(el).backgroundImage).toBe("none");
    });

    it("keeps the tint of a plain button on hover", async () => {
      const el = mount('<swell-button appearance="plain">Edit</swell-button>');
      await userEvent.hover(el);
      expect(getComputedStyle(el).backgroundImage).not.toBe("none");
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
});
