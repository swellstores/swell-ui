import { afterEach, describe, expect, it, vi } from "vitest";
import { page, server, userEvent } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import { mount, probe, tabFromField } from "../../../testing/probe.ts";
import "../button/button.ts";
import "../link/link.ts";
import { SwellInput } from "./input.ts";

const DANGER = "rgb(215, 55, 61)";
const TRANSPARENT = "rgba(0, 0, 0, 0)";

const control = (el: Element) => el.querySelector("input") as HTMLInputElement;
const part = (el: Element, name: string) =>
  el.querySelector(`.swell-input-${name}`) as HTMLElement;
/** Whether the browser has a month field: Chromium does, and WebKit on Linux. */
const hasMonthField =
  Object.assign(document.createElement("input"), { type: "month" }).type ===
  "month";
/** The visible field: the frame in the shadow root around the native input. */
const frame = (el: Element) =>
  el.shadowRoot?.querySelector('[part="frame"]') as HTMLElement;
/** Finishes the frame's transitions, so its colors are final. */
const settled = (el: Element) => {
  for (const animation of frame(el).getAnimations()) animation.finish();
  return getComputedStyle(frame(el));
};

/** Waits one task: the button runs its form action after the click finishes dispatching. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

function form(html: string) {
  const element = mount<HTMLFormElement>(`<form>${html}</form>`);
  const submit = vi.fn((event: Event) => event.preventDefault());
  element.addEventListener("submit", submit);
  return submit;
}

afterEach(() => {
  document.body.replaceChildren();
  configure({});
});

/** Where the label's text starts or ends: its box without its inline padding. */
function textEdge(el: Element, side: "left" | "right"): number {
  const label = part(el, "label");
  const box = label.getBoundingClientRect();
  const style = getComputedStyle(label);
  return side === "left"
    ? box.left + parseFloat(style.paddingLeft)
    : box.right - parseFloat(style.paddingRight);
}

/** Where the native input's text starts. */
function controlTextLeft(el: Element): number {
  const input = control(el);
  const style = getComputedStyle(input);
  return (
    input.getBoundingClientRect().left +
    parseFloat(style.borderLeftWidth) +
    parseFloat(style.paddingLeft)
  );
}

describe("swell-input", () => {
  it("draws a disabled field from field.disabled: its fade, a fill over its background and its text", () => {
    const el = mount(
      '<swell-input label="SKU" value="TS-01" disabled></swell-input>',
    );
    expect(getComputedStyle(frame(el)).opacity).toBe("0.5");
    configure({
      field: {
        disabled: {
          opacity: 1,
          color: { background: "#101010", foreground: "#202020" },
        },
      },
    });
    const style = getComputedStyle(frame(el));
    expect(style.opacity).toBe("1");
    expect(style.backgroundImage).toContain("rgb(16, 16, 16)");
    expect(getComputedStyle(el.querySelector("input") as Element).color).toBe(
      "rgb(32, 32, 32)",
    );
  });

  it("rounds its frame by the radius of its size", () => {
    configure({ border: { small: { radius: "4px" } } });
    const small = mount('<swell-input label="A" size="small"></swell-input>');
    expect(getComputedStyle(frame(small)).borderTopLeftRadius).toBe("4px");
  });

  it("labels its native input and describes it with the hint", async () => {
    const el = mount(
      '<swell-input label="Email" hint="We send the receipt here"></swell-input>',
    );
    const input = page.getByLabelText("Email");
    expect(input.element()).toBe(control(el));
    await expect
      .element(input)
      .toHaveAccessibleDescription("We send the receipt here");
  });

  it("shows the error and marks the input while invalid", async () => {
    const el = mount(
      '<swell-input label="Email" hint="For the receipt" error="Enter an email" invalid></swell-input>',
    );
    const input = control(el);
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(part(el, "error").hidden).toBe(false);
    await expect
      .element(page.getByLabelText("Email"))
      .toHaveAccessibleDescription("For the receipt Enter an email");
    expect(settled(el).borderTopColor).toBe(DANGER);
    el.removeAttribute("invalid");
    expect(input.hasAttribute("aria-invalid")).toBe(false);
    expect(part(el, "error").hidden).toBe(true);
  });

  it("reports typing through its own events and value", async () => {
    const el = mount<SwellInput>('<swell-input label="Name"></swell-input>');
    const onInput = vi.fn();
    el.addEventListener("input", onInput);
    await userEvent.type(page.getByLabelText("Name"), "Ada");
    expect(onInput).toHaveBeenCalledTimes(3);
    expect(el.value).toBe("Ada");
    el.value = "Grace";
    expect(control(el).value).toBe("Grace");
  });

  it("takes part in its form", async () => {
    const form = mount<HTMLFormElement>(
      '<form><swell-input label="Email" name="email" value="a@b.c"></swell-input></form>',
    );
    const input = page.getByLabelText("Email");
    await userEvent.clear(input);
    await userEvent.type(input, "ada@example.com");
    expect(new FormData(form).get("email")).toBe("ada@example.com");
    form.reset();
    expect(new FormData(form).get("email")).toBe("a@b.c");
  });

  it("keeps a value set before it was connected", () => {
    const el = document.createElement("swell-input");
    el.value = "early";
    document.body.append(el);
    expect(control(el).value).toBe("early");
  });

  it("keeps a value set before it was defined", () => {
    const el = document.createElement("swell-input-later") as SwellInput;
    el.value = "earlier";
    document.body.append(el);
    customElements.define("swell-input-later", class extends SwellInput {});
    expect(control(el).value).toBe("earlier");
  });

  it("keeps one set of markup and the value when it moves", async () => {
    const el = mount<SwellInput>('<swell-input label="City"></swell-input>');
    await userEvent.type(page.getByLabelText("City"), "Oslo");
    document.body.append(el);
    expect(el.querySelectorAll("input, label")).toHaveLength(2);
    expect(el.value).toBe("Oslo");
  });

  it("renders its own markup and ids when it is cloned", () => {
    const el = mount(
      '<swell-input label="City" hint="Where we deliver"></swell-input>',
    );
    document.body.append(el.cloneNode(true));
    const ids = [...document.querySelectorAll("[id]")].map((node) => node.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(document.querySelectorAll("swell-input input")).toHaveLength(2);
  });

  it("keeps its parts in light DOM and lays them out in its shadow root", () => {
    const el = mount(
      '<swell-input label="City" hint="Where we deliver" error="Required" invalid></swell-input>',
    );
    for (const name of ["label", "control", "hint", "error"])
      expect(part(el, name).parentElement).toBe(el);
    expect(frame(el)).not.toBeNull();
    expect(control(el).assignedSlot?.closest('[part="frame"]')).toBe(frame(el));
    expect(part(el, "hint").assignedSlot?.closest('[part="frame"]')).toBeNull();
  });

  it("puts a floating label inside the frame and a label above it outside", () => {
    const el = mount('<swell-input label="City"></swell-input>');
    const label = part(el, "label");
    expect(label.assignedSlot?.closest('[part="frame"]')).toBe(frame(el));
    configure({ field: { label: { position: "above" } } });
    expect(label.assignedSlot?.closest('[part="frame"]')).toBeNull();
    expect(label.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      frame(el).getBoundingClientRect().top,
    );
  });

  it("is styled inside a host's shadow root", () => {
    const outside = mount('<swell-input label="A"></swell-input>');
    const host = mount("<div></div>");
    host.attachShadow({ mode: "open" }).innerHTML =
      '<swell-input label="B"></swell-input>';
    const inside = host.shadowRoot?.querySelector("swell-input") as Element;
    expect(getComputedStyle(frame(inside)).borderTopColor).toBe(
      getComputedStyle(frame(outside)).borderTopColor,
    );
    expect(getComputedStyle(frame(inside)).height).toBe("48px");
    expect(getComputedStyle(control(inside)).borderTopWidth).toBe("0px");
  });

  it("passes its attributes to the native input and its focus", async () => {
    tabFromField();
    const el = mount<SwellInput>(
      '<swell-input label="Email" type="email" autocomplete="email" required></swell-input>',
    );
    const input = control(el);
    expect(input.type).toBe("email");
    expect(input.getAttribute("autocomplete")).toBe("email");
    expect(input.required).toBe(true);
    await userEvent.tab();
    expect(document.activeElement).toBe(input);
    input.blur();
    el.focus();
    expect(document.activeElement).toBe(input);
    el.setAttribute("disabled", "");
    expect(input.disabled).toBe(true);
  });

  it("reflects its states as properties, set before and after it connects", () => {
    const el = document.createElement("swell-input");
    el.disabled = true;
    el.required = true;
    el.readOnly = true;
    el.invalid = true;
    el.name = "email";
    document.body.append(el);
    const input = control(el);
    expect([
      input.disabled,
      input.required,
      input.readOnly,
      input.name,
    ]).toEqual([true, true, true, "email"]);
    expect(input.getAttribute("aria-invalid")).toBe("true");
    el.disabled = false;
    el.invalid = false;
    expect(el.hasAttribute("disabled")).toBe(false);
    expect(input.disabled).toBe(false);
    expect(input.hasAttribute("aria-invalid")).toBe(false);
  });

  it("keeps the typed value in a deep clone", async () => {
    const el = mount<SwellInput>('<swell-input label="Email"></swell-input>');
    await userEvent.fill(page.getByLabelText("Email"), "typed");
    const clone = el.cloneNode(true) as SwellInput;
    document.body.append(clone);
    expect(clone.value).toBe("typed");
    expect(control(clone).id).not.toBe(control(el).id);
    expect(clone.querySelectorAll("input")).toHaveLength(1);
  });

  it("lets a clone of an untouched field follow its value attribute", () => {
    const el = mount<SwellInput>('<swell-input value="a"></swell-input>');
    const clone = el.cloneNode(true) as SwellInput;
    document.body.append(clone);
    clone.setAttribute("value", "b");
    expect(clone.value).toBe("b");
  });

  it("keeps a disabled state set before it was defined", () => {
    const el = document.createElement("swell-input-late") as SwellInput;
    el.disabled = true;
    document.body.append(el);
    customElements.define("swell-input-late", class extends SwellInput {});
    expect(control(el).disabled).toBe(true);
  });

  it("takes its name from its aria-label while it has no label", async () => {
    const el = mount('<swell-input aria-label="Cost of TS-01"></swell-input>');
    await expect
      .element(page.getByRole("textbox", { name: "Cost of TS-01" }))
      .toBeInTheDocument();
    el.setAttribute("label", "Cost");
    expect(control(el).hasAttribute("aria-label")).toBe(false);
    el.setAttribute("label", "");
    expect(control(el).getAttribute("aria-label")).toBe("Cost of TS-01");
    el.setAttribute("aria-label", "Cost of TS-02");
    expect(control(el).getAttribute("aria-label")).toBe("Cost of TS-02");
    el.removeAttribute("aria-label");
    expect(control(el).hasAttribute("aria-label")).toBe(false);
  });

  it("leaves a name the host gave the native input", () => {
    const el = mount("<swell-input></swell-input>");
    control(el).setAttribute("aria-label", "Cost");
    el.setAttribute("label", "Price");
    expect(control(el).getAttribute("aria-label")).toBe("Cost");
  });

  describe("dates and times", () => {
    const VALUES = {
      date: "2026-12-28",
      time: "14:30",
      "datetime-local": "2026-12-28T14:30",
      month: "2026-12",
    };
    const MUTED = () => probe("var(--swell-color-muted)", "color");
    const fill = (el: Element) =>
      getComputedStyle(control(el)).getPropertyValue("-webkit-text-fill-color");

    it.each(Object.entries(VALUES))(
      "takes and gives a %s in one form, quiet while it is empty",
      (type, value) => {
        const el = mount<SwellInput>(
          `<swell-input label="Due" type="${type}"></swell-input>`,
        );
        const input = control(el);
        // Firefox and WebKit have no month field.
        const drawn = input.type === type;
        expect(drawn || type === "month").toBe(true);
        if (drawn) expect(fill(el)).toBe(MUTED());
        el.value = value;
        expect([el.value, input.value]).toEqual([value, value]);
        expect(input.checkValidity()).toBe(true);
        expect(fill(el)).not.toBe(MUTED());
        el.value = "";
        if (drawn) expect(fill(el)).toBe(MUTED());
      },
    );

    it.each(["date", "time", "datetime-local"])(
      "keeps the label of an empty %s above the browser's own text",
      (type) => {
        const el = mount(
          `<swell-input label="Due" type="${type}"></swell-input>`,
        );
        const raised = mount(
          '<swell-input label="Due" value="1"></swell-input>',
        );
        const top = (field: Element) =>
          part(field, "label").getBoundingClientRect().top -
          field.getBoundingClientRect().top;
        for (const field of [el, raised])
          for (const animation of field.getAnimations({ subtree: true }))
            animation.finish();
        expect(top(el)).toBeCloseTo(top(raised), 1);
      },
    );

    it("keeps the other parts of a date when the host sets the value it told of again", () => {
      const el = mount<SwellInput>(
        '<swell-input label="Due" type="date"></swell-input>',
      );
      const native = el.querySelector("input") as HTMLInputElement;
      const set = vi.spyOn(HTMLInputElement.prototype, "value", "set");
      // A date with a part left out has the value "": to set it again would clear the other parts.
      el.value = native.value;
      el.value = null as unknown as string;
      expect(set).not.toHaveBeenCalled();
      el.value = VALUES.date;
      expect(native.value).toBe(VALUES.date);
      set.mockRestore();
    });

    it("is quiet again when its form is reset, and as loud as any text in another type", async () => {
      const host = mount<HTMLFormElement>(
        '<form><swell-input label="Due" type="date"></swell-input></form>',
      );
      const el = host.querySelector("swell-input") as SwellInput;
      el.value = VALUES.date;
      host.reset();
      await expect.poll(() => fill(el)).toBe(MUTED());
      el.setAttribute("type", "text");
      expect(fill(el)).not.toBe(MUTED());
    });

    it("keeps a date in its range and steps", () => {
      const el = mount<SwellInput>(
        '<swell-input label="Due" type="date" min="2026-12-01" max="2026-12-31" step="7"></swell-input>',
      );
      const { validity } = control(el);
      el.value = "2026-11-30";
      expect(validity.rangeUnderflow).toBe(true);
      el.value = "2027-01-01";
      expect(validity.rangeOverflow).toBe(true);
      el.value = "2026-12-02";
      expect(validity.stepMismatch).toBe(true);
      el.value = "2026-12-08";
      expect(validity.valid).toBe(true);
    });

    it.skipIf(hasMonthField)(
      "takes a written month where the browser has no month field",
      () => {
        const el = mount<SwellInput>(
          '<swell-input type="month" aria-label="Month"></swell-input>',
        );
        const input = control(el);
        expect(input.placeholder).toMatch(/^\d{4}-\d{2}$/);
        el.value = "December";
        expect(input.validity.patternMismatch).toBe(true);
        el.value = "2026-12";
        expect(input.validity.valid).toBe(true);
        el.setAttribute("type", "text");
        expect([input.placeholder, input.hasAttribute("pattern")]).toEqual([
          " ",
          false,
        ]);
      },
    );

    const FORM =
      '<swell-input label="Due" type="date" value="2026-12-28"></swell-input><swell-input label="Name"></swell-input><swell-button>Save</swell-button>';

    it("submits through the form's swell-button on Enter, and leaves no button behind", async () => {
      const submit = form(FORM);
      const el = document.querySelector("swell-input") as SwellInput;
      el.focus();
      await userEvent.keyboard("{Enter}");
      await settle();
      expect(submit).toHaveBeenCalledTimes(1);
      expect(el.querySelector("button")).toBeNull();
    });

    it.skipIf(server.browser === "webkit")(
      "opens the picker and submits nothing on Enter on the browser's own button",
      async () => {
        const submit = form(FORM);
        const el = document.querySelector("swell-input") as SwellInput;
        el.focus();
        await userEvent.keyboard("{Tab}{Tab}{Tab}");
        expect(document.activeElement).toBe(control(el));
        await userEvent.keyboard("{Enter}");
        await settle();
        expect(submit).not.toHaveBeenCalled();
        await userEvent.keyboard("{Escape}");
      },
    );
  });

  describe("optional marker", () => {
    it("ends the label with the marker, which joins the field's name", async () => {
      const el = mount(
        '<swell-input label="Phone" optional="(optional)"></swell-input>',
      );
      expect(part(el, "optional").textContent).toBe(" (optional)");
      await expect
        .element(page.getByRole("textbox", { name: "Phone (optional)" }))
        .toBeInTheDocument();
    });

    it("follows the attribute and keeps the marker when the label changes", () => {
      const el = mount(
        '<swell-input label="Phone" optional="(optional)"></swell-input>',
      );
      el.setAttribute("optional", "(необязательно)");
      el.setAttribute("label", "Телефон");
      expect(part(el, "label").textContent).toBe("Телефон (необязательно)");
      el.removeAttribute("optional");
      expect(part(el, "label").textContent).toBe("Телефон");
      expect(part(el, "optional")).toBeNull();
    });

    it("shows nothing with an empty marker or without a label", () => {
      const empty = mount('<swell-input label="Phone" optional></swell-input>');
      expect(part(empty, "optional")).toBeNull();
      const unlabelled = mount(
        '<swell-input optional="(optional)" aria-label="Phone"></swell-input>',
      );
      expect(part(unlabelled, "label").hidden).toBe(true);
      expect(part(unlabelled, "optional")).toBeNull();
    });

    it("draws the marker quiet and at the body weight above the field", () => {
      configure({ field: { label: { position: "above" } } });
      const el = mount(
        '<swell-input label="Phone" optional="(optional)"></swell-input>',
      );
      const style = getComputedStyle(part(el, "optional"));
      expect(style.color).toBe(
        probe("var(--swell-color-secondary-foreground)", "color"),
      );
      expect(style.fontWeight).toBe("400");
    });

    it("gives the marker the weight of a raised floating label", () => {
      const el = mount(
        '<swell-input label="Phone" optional="(optional)"></swell-input>',
      );
      control(el).focus();
      for (const animation of part(el, "label").getAnimations())
        animation.finish();
      expect(getComputedStyle(part(el, "optional")).fontWeight).toBe("500");
    });
  });

  describe("Enter in the field", () => {
    it("submits through the form's swell-button, with two fields", async () => {
      const submit = form(
        '<swell-input label="First"></swell-input><swell-input label="Last"></swell-input><swell-button>Pay</swell-button>',
      );
      await userEvent.type(page.getByLabelText("First"), "Ada{Enter}");
      await settle();
      expect(submit).toHaveBeenCalledTimes(1);
    });

    it("submits once with a single field", async () => {
      const submit = form(
        '<swell-input label="Code"></swell-input><swell-button>Apply</swell-button>',
      );
      await userEvent.type(page.getByLabelText("Code"), "A1{Enter}");
      await settle();
      expect(submit).toHaveBeenCalledTimes(1);
    });

    it("leaves a native submit button to the browser", async () => {
      const submit = form(
        '<swell-input label="A"></swell-input><swell-input label="B"></swell-input><button>Go</button>',
      );
      await userEvent.type(page.getByLabelText("A"), "x{Enter}");
      await settle();
      expect(submit).toHaveBeenCalledTimes(1);
    });

    it("doesn't submit when the form's submit button is disabled", async () => {
      const submit = form(
        '<swell-input label="A"></swell-input><swell-input label="B"></swell-input><swell-button disabled>Pay</swell-button>',
      );
      await userEvent.type(page.getByLabelText("A"), "x{Enter}");
      await settle();
      expect(submit).not.toHaveBeenCalled();
    });
  });

  describe("appearance and size", () => {
    it("styles the label from the field label tokens", () => {
      configure({ field: { label: { position: "above" } } });
      const label = part(
        mount('<swell-input label="Email"></swell-input>'),
        "label",
      );
      const style = getComputedStyle(label);
      expect([style.fontSize, style.fontWeight]).toEqual(["13px", "600"]);
      expect(style.color).toBe(
        probe("var(--swell-field-label-color-foreground)", "color"),
      );
      configure({
        control: { font: { size: "18px" } },
        field: { label: { position: "above" } },
      });
      expect(getComputedStyle(label).fontSize).toBe("17px");
    });

    it.each([
      ["xsmall", "12px", "12px", "16px"],
      ["small", "13px", "12px", "17px"],
      ["medium", "14px", "13px", "18px"],
      ["large", "16px", "15px", "20px"],
      ["xlarge", "18px", "17px", "22px"],
    ])(
      "takes its measures from the text of size %s: padding %s, label and hint %s, icons %s",
      (size, text, label, width) => {
        configure({ field: { label: { position: "above" } } });
        const el = mount(
          `<swell-input size="${size}" label="Email" hint="We send the receipt here."><svg slot="start" viewBox="0 0 24 24"></svg></swell-input>`,
        );
        const style = getComputedStyle(control(el));
        expect([style.fontSize, style.paddingInlineEnd]).toEqual([text, text]);
        expect(getComputedStyle(part(el, "label")).fontSize).toBe(label);
        expect(getComputedStyle(part(el, "hint")).fontSize).toBe(label);
        expect(
          getComputedStyle(el.querySelector('svg[slot="start"]') as Element)
            .width,
        ).toBe(width);
      },
    );

    it("draws the border in the focus color while focused", () => {
      const el = mount('<swell-input label="Email"></swell-input>');
      control(el).focus();
      expect(settled(el).borderTopColor).toBe(
        probe("var(--swell-focus-color)", "border-top-color"),
      );
    });

    it("shows focus with its border and a ring, without an outline", () => {
      const el = mount('<swell-input label="Email"></swell-input>');
      control(el).focus();
      expect(getComputedStyle(control(el)).outlineStyle).toBe("none");
      expect(settled(el).boxShadow).not.toBe("none");
    });

    for (const appearance of ["outline", "filled", "underline"])
      it(`keeps the danger look on a focused invalid ${appearance} field and thickens its line`, () => {
        const el = mount(
          `<swell-input label="Email" appearance="${appearance}" error="Enter an email" invalid></swell-input>`,
        );
        const blurred = settled(el).boxShadow;
        control(el).focus();
        const style = settled(el);
        const danger = probe("var(--swell-color-danger)", "border-top-color");
        expect(style.borderBottomColor).toBe(danger);
        expect(style.boxShadow).toContain(danger);
        expect(style.boxShadow).not.toBe(blurred);
        if (appearance === "outline")
          expect(style.boxShadow).toContain(
            probe("var(--swell-field-invalid-color-ring)"),
          );
      });

    it("darkens the border on hover", async () => {
      const el = mount('<swell-input label="Email"></swell-input>');
      await userEvent.hover(control(el));
      expect(settled(el).borderTopColor).toBe(
        probe("var(--swell-field-hover-color-border)", "border-top-color"),
      );
    });

    it("takes its hover border and its rings from the field states", async () => {
      configure({
        field: {
          hover: { color: { border: "#112233" } },
          focus: { color: { ring: "#445566" } },
          invalid: { color: { ring: "#778899" } },
        },
      });
      const el = mount('<swell-input label="Email"></swell-input>');
      await userEvent.hover(control(el));
      expect(settled(el).borderTopColor).toBe("rgb(17, 34, 51)");
      control(el).focus();
      expect(settled(el).boxShadow).toContain("rgb(68, 85, 102)");
      control(el).blur();
      el.setAttribute("invalid", "");
      expect(settled(el).boxShadow).toContain("rgb(119, 136, 153)");
    });

    it("dims a disabled field", () => {
      const el = mount('<swell-input label="Email" disabled></swell-input>');
      expect(getComputedStyle(frame(el)).opacity).toBe("0.5");
    });

    it("rings an invalid field at 9% and shows its error without an icon", () => {
      const el = mount(
        '<swell-input label="Email" error="Enter an email" invalid></swell-input>',
      );
      expect(settled(el).boxShadow).toContain(
        probe("var(--swell-field-invalid-color-ring)"),
      );
      expect(part(el, "error").querySelector("svg")).toBeNull();
      expect(part(el, "error").textContent).toBe("Enter an email");
    });

    it("gives a focused invalid field the focus ring of a valid one with field.invalid.focus at focus, its border still in the danger color", () => {
      configure({
        field: {
          invalid: { focus: "focus" },
          focus: { color: { ring: "#101010" } },
        },
      });
      const el = mount('<swell-input label="Email" invalid></swell-input>');
      expect(el.matches(":state(invalid-focus)")).toBe(true);
      (el.querySelector("input") as HTMLInputElement).focus();
      const style = settled(el);
      expect(style.boxShadow).toContain("rgb(16, 16, 16)");
      expect(style.boxShadow).not.toContain("inset");
      expect(style.borderTopColor).toBe(
        probe("var(--swell-color-danger)", "border-top-color"),
      );
    });

    it("slides its error in", () => {
      const el = mount(
        '<swell-input label="Email" error="Enter an email" invalid></swell-input>',
      );
      const [entrance] = part(el, "error").getAnimations();
      expect(entrance).toBeDefined();
      const [from] =
        (entrance?.effect as KeyframeEffect | null)?.getKeyframes() ?? [];
      expect(from?.opacity).toBe("0");
      expect(from?.transform).toBe("translateY(-6px)");
    });

    it("shakes an invalid field like the prototype", () => {
      const el = mount('<swell-input label="Email" invalid></swell-input>');
      const [shake] = frame(el)
        .getAnimations()
        .filter((animation) => animation instanceof CSSAnimation);
      const frames =
        (shake?.effect as KeyframeEffect | null)?.getKeyframes() ?? [];
      const at = (offset: number) =>
        frames.find((frame) => Math.abs((frame.offset ?? -1) - offset) < 0.001)
          ?.transform;
      expect([at(0.1), at(0.2), at(0.3), at(0.4)]).toEqual([
        "translateX(-1px)",
        "translateX(2px)",
        "translateX(-5px)",
        "translateX(5px)",
      ]);
    });

    it("draws its placeholder in the quiet color at full strength, for 4.5:1", () => {
      const input = control(
        mount('<swell-input placeholder="Search products"></swell-input>'),
      );
      const placeholder = getComputedStyle(input, "::placeholder");
      expect(placeholder.color).toBe(
        probe("var(--swell-color-secondary-foreground)", "color"),
      );
      expect(placeholder.opacity).toBe("1");
    });

    it("draws an outline field with four borders", () => {
      const style = getComputedStyle(
        frame(mount('<swell-input label="A"></swell-input>')),
      );
      expect([
        style.borderTopWidth,
        style.borderLeftWidth,
        style.borderBottomWidth,
      ]).toEqual(["1px", "1px", "1px"]);
      expect(style.borderTopColor).toBe(
        probe("var(--swell-field-color-border)", "border-top-color"),
      );
      expect(style.backgroundColor).toBe(TRANSPARENT);
    });

    it("draws a filled field with a fill and a bottom border", () => {
      const style = getComputedStyle(
        frame(
          mount('<swell-input label="A" appearance="filled"></swell-input>'),
        ),
      );
      expect(style.backgroundColor).toBe(
        probe("var(--swell-field-color-background)"),
      );
      expect([style.borderTopWidth, style.borderBottomWidth]).toEqual([
        "0px",
        "1px",
      ]);
    });

    it("draws an underline field with a bottom border only", () => {
      const style = getComputedStyle(
        frame(
          mount('<swell-input label="A" appearance="underline"></swell-input>'),
        ),
      );
      expect(style.backgroundColor).toBe(TRANSPARENT);
      expect([style.borderTopWidth, style.borderBottomWidth]).toEqual([
        "0px",
        "1px",
      ]);
    });

    it.each([
      ["xsmall", "32px"],
      ["small", "40px"],
      ["large", "56px"],
      ["xlarge", "64px"],
    ])("takes the height of the control of its size: %s", (size, height) => {
      expect(
        getComputedStyle(
          frame(mount(`<swell-input label="A" size="${size}"></swell-input>`)),
        ).height,
      ).toBe(height);
    });

    it("puts its label above at size xsmall, where a floating label has no room", () => {
      configure({ field: { label: { position: "floating" } } });
      const el = mount(
        '<swell-input label="Email" size="xsmall"></swell-input>',
      );
      expect(el.matches(":state(above)")).toBe(true);
      el.removeAttribute("size");
      expect(el.matches(":state(floating)")).toBe(true);
    });

    it("styles the hint as a caption", () => {
      const hint = part(
        mount('<swell-input label="A" hint="Optional"></swell-input>'),
        "hint",
      );
      expect(getComputedStyle(hint).color).toBe(
        probe("var(--swell-color-secondary-foreground)", "color"),
      );
      expect(getComputedStyle(hint).fontSize).toBe("13px");
    });

    it("draws the hint and the error from the base font and the quiet color", () => {
      configure({
        font: { family: "Georgia", weight: 300, tracking: 0.05, leading: 2 },
        color: { secondary: { foreground: "#008000" } },
      });
      const el = mount(
        '<swell-input label="A" hint="Optional" error="Required" invalid></swell-input>',
      );
      const hint = getComputedStyle(part(el, "hint"));
      expect(hint.fontFamily).toContain("Georgia");
      expect(hint.fontWeight).toBe("300");
      expect(hint.letterSpacing).toBe("0.65px");
      expect(hint.lineHeight).toBe("26px");
      expect(hint.color).toBe("rgb(0, 128, 0)");
      const error = getComputedStyle(part(el, "error"));
      expect(error.fontFamily).toContain("Georgia");
      expect(error.fontWeight).toBe("600");
    });

    it("weighs the error by field.error.font.weight", () => {
      configure({ field: { error: { font: { weight: 400 } } } });
      const el = mount(
        '<swell-input label="A" error="Required" invalid></swell-input>',
      );
      expect(getComputedStyle(part(el, "error")).fontWeight).toBe("400");
    });

    it("takes the hint font from the base font, not from text", () => {
      configure({
        font: { family: "Georgia" },
        components: { text: { font: { family: "Courier" } } },
      });
      const el = mount('<swell-input label="A" hint="Optional"></swell-input>');
      expect(getComputedStyle(part(el, "hint")).fontFamily).toBe("Georgia");
    });
  });

  describe("floating label", () => {
    const floating = () =>
      configure({ field: { label: { position: "floating" } } });

    it("floats its label without a configuration", () => {
      const el = mount('<swell-input label="City"></swell-input>');
      expect(el.matches(":state(floating)")).toBe(true);
    });

    it("shows the placeholder of a field without a label", () => {
      const input = control(
        mount('<swell-input placeholder="Search products"></swell-input>'),
      );
      expect(getComputedStyle(input, "::placeholder").color).not.toBe(
        TRANSPARENT,
      );
    });

    it("hides a placeholder while the label rests on it", () => {
      floating();
      const input = control(
        mount(
          '<swell-input label="Name" placeholder="Ada Lovelace"></swell-input>',
        ),
      );
      expect(getComputedStyle(input, "::placeholder").opacity).toBe("0");
      input.focus();
      expect(getComputedStyle(input, "::placeholder").opacity).toBe("1");
    });

    it("keeps the quiet label color while raised", async () => {
      configure({
        field: { label: { color: { foreground: "#123456" } } },
      });
      const el = mount('<swell-input label="City"></swell-input>');
      await userEvent.type(page.getByLabelText("City"), "Oslo");
      control(el).blur();
      expect(getComputedStyle(part(el, "label")).color).toBe(
        probe("var(--swell-color-secondary-foreground)", "color"),
      );
    });

    it("raises its label to 12px, weight 500, 6px from the top", () => {
      const el = mount('<swell-input label="City"></swell-input>');
      control(el).focus();
      const label = part(el, "label");
      for (const animation of label.getAnimations()) animation.finish();
      const style = getComputedStyle(label);
      expect([style.fontSize, style.fontWeight, style.lineHeight]).toEqual([
        "12px",
        "500",
        "16px",
      ]);
      const top =
        label.getBoundingClientRect().top -
        frame(el).getBoundingClientRect().top;
      expect(Math.abs(top - 6)).toBeLessThanOrEqual(0.5);
    });

    it("keeps its raised label 2px inside a frame whose height leaves little room for its text", () => {
      configure({ font: { size: "15px" }, control: { height: "40px" } });
      const el = mount('<swell-input label="City"></swell-input>');
      control(el).focus();
      const label = part(el, "label");
      for (const animation of label.getAnimations()) animation.finish();
      expect(
        label.getBoundingClientRect().top -
          frame(el).getBoundingClientRect().top,
      ).toBeGreaterThanOrEqual(1.9);
    });

    it.each([
      ["small", "11px"],
      ["medium", "12px"],
      ["large", "13px"],
      ["xlarge", "13px"],
    ])(
      "raises its label to the size its text gives: %s, %s",
      (size, raised) => {
        const el = mount(
          `<swell-input label="City" size="${size}"></swell-input>`,
        );
        control(el).focus();
        const label = part(el, "label");
        for (const animation of label.getAnimations()) animation.finish();
        expect(getComputedStyle(label).fontSize).toBe(raised);
      },
    );

    it("animates the size of its label", () => {
      const label = part(
        mount('<swell-input label="City"></swell-input>'),
        "label",
      );
      const properties = getComputedStyle(label).transitionProperty;
      expect(properties).toContain("font-size");
      expect(properties).toContain("line-height");
    });

    it("centers its text 32px from the top under a floating label", () => {
      const input = control(
        mount('<swell-input label="City" value="Oslo"></swell-input>'),
      );
      const style = getComputedStyle(input);
      const box = input.getBoundingClientRect();
      const field = frame(
        input.parentElement as Element,
      ).getBoundingClientRect();
      const top =
        parseFloat(style.borderTopWidth) + parseFloat(style.paddingTop);
      const bottom =
        parseFloat(style.borderBottomWidth) + parseFloat(style.paddingBottom);
      expect(
        box.top - field.top + top + (box.height - top - bottom) / 2,
      ).toBeCloseTo(32, 0);
    });

    it("puts the floating label at the inline start", () => {
      const el = mount<HTMLElement>(
        '<div dir="rtl"><swell-input label="City"></swell-input></div>',
      ).firstElementChild as HTMLElement;
      const gap =
        frame(el).getBoundingClientRect().right - textEdge(el, "right");
      expect(Math.abs(gap - 15)).toBeLessThanOrEqual(0.5);
    });

    it("lines the label up with the text of an underline field", () => {
      floating();
      const el = mount(
        '<swell-input label="City" appearance="underline"></swell-input>',
      );
      expect(textEdge(el, "left") - controlTextLeft(el)).toBe(0);
    });

    it("lines the floating label up with the text in a filled field", () => {
      const el = mount(
        '<swell-input label="City" appearance="filled"></swell-input>',
      );
      expect(
        Math.abs(textEdge(el, "left") - controlTextLeft(el)),
      ).toBeLessThanOrEqual(0.5);
    });

    it("keeps no room for a label it doesn't have", () => {
      floating();
      expect(
        getComputedStyle(control(mount("<swell-input></swell-input>")))
          .paddingTop,
      ).toBe("0px");
    });

    it.each(
      ["small", "medium", "large", "xlarge"].flatMap((size) =>
        ["outline", "filled", "underline"].map((appearance) => ({
          size,
          appearance,
        })),
      ),
    )(
      "centers the raised label and the text as one block: $size $appearance",
      ({ size, appearance }) => {
        floating();
        const el = mount(
          `<swell-input label="Email" value="anna@example.com" size="${size}" appearance="${appearance}"></swell-input>`,
        );
        const input = control(el);
        const style = getComputedStyle(input);
        const box = input.getBoundingClientRect();
        const field = frame(el).getBoundingClientRect();
        const label = part(el, "label").getBoundingClientRect();
        const contentTop =
          box.top +
          parseFloat(style.borderTopWidth) +
          parseFloat(style.paddingTop);
        const contentBottom =
          box.bottom -
          parseFloat(style.borderBottomWidth) -
          parseFloat(style.paddingBottom);
        const line = parseFloat(style.lineHeight);
        const textTop = contentTop + (contentBottom - contentTop - line) / 2;
        const textBottom = textTop + line;
        expect(label.bottom).toBeLessThanOrEqual(textTop + 0.5);
        expect(
          Math.abs(label.top - field.top - (field.bottom - textBottom)),
          // The prototype's block sits 1.5px below the middle: 6px above the label, 7.5px under the text.
        ).toBeLessThanOrEqual(2);
      },
    );

    it("raises the label when the field has a value", async () => {
      configure({ field: { label: { position: "floating" } } });
      const el = mount('<swell-input label="City"></swell-input>');
      expect(el.matches(":state(floating)")).toBe(true);
      expect(getComputedStyle(part(el, "label")).fontSize).toBe("14px");
      await userEvent.type(page.getByLabelText("City"), "Oslo");
      control(el).blur();
      for (const animation of part(el, "label").getAnimations())
        animation.finish();
      expect(getComputedStyle(part(el, "label")).fontSize).toBe("12px");
    });
  });

  describe("start and end content", () => {
    const GIF =
      "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
    const icon = (slot: string, extra = "") =>
      `<svg slot="${slot}" viewBox="0 0 24 24" aria-hidden="true"${extra}><circle cx="12" cy="12" r="8"></circle></svg>`;
    const box = (node: Element) => node.getBoundingClientRect();
    const middle = (node: Element) => (box(node).top + box(node).bottom) / 2;
    const host = (el: Element, slot: string) =>
      el.querySelector(`[slot="${slot}"]`) as HTMLElement;
    const shadowPart = (el: Element, name: string) =>
      el.shadowRoot?.querySelector(`[part="${name}"]`) as HTMLElement;

    it("keeps the host's start and end children and shows them in the frame", () => {
      const el = mount(
        `<swell-input label="Card">${icon("start")}<img slot="end" alt="" width="32" height="20" src="${GIF}"></swell-input>`,
      );
      const [start, end] = [host(el, "start"), host(el, "end")];
      for (const node of [start, end]) {
        expect(node.parentElement).toBe(el);
        expect(node.assignedSlot?.closest('[part="frame"]')).toBe(frame(el));
      }
      expect(box(start).right).toBeLessThanOrEqual(box(control(el)).left + 0.5);
      expect(box(control(el)).right).toBeLessThanOrEqual(box(end).left + 0.5);
    });

    it("draws a start svg at 18px in the quiet color, 13px from the edge", () => {
      const el = mount(
        `<swell-input label="Address">${icon("start")}</swell-input>`,
      );
      const svg = host(el, "start");
      expect([box(svg).width, box(svg).height]).toEqual([18, 18]);
      expect(getComputedStyle(svg).color).toBe(
        probe("var(--swell-color-secondary-foreground)", "color"),
      );
      expect(
        Math.abs(box(svg).left - box(frame(el)).left - 13),
      ).toBeLessThanOrEqual(0.5);
      expect(Math.abs(middle(svg) - middle(frame(el)))).toBeLessThanOrEqual(
        0.5,
      );
    });

    it("keeps the size of other end content and centers it", () => {
      const el = mount(
        `<swell-input label="Card"><img slot="end" alt="Visa" width="32" height="20" src="${GIF}"></swell-input>`,
      );
      const logo = host(el, "end");
      expect([box(logo).width, box(logo).height]).toEqual([32, 20]);
      expect(Math.abs(middle(logo) - middle(frame(el)))).toBeLessThanOrEqual(
        0.5,
      );
    });

    it("starts the text and the floating label 41px from the edge after a start icon", () => {
      const el = mount(
        `<swell-input label="Address">${icon("start")}</swell-input>`,
      );
      const left = box(frame(el)).left;
      expect(Math.abs(controlTextLeft(el) - left - 41)).toBeLessThanOrEqual(
        0.5,
      );
      expect(Math.abs(textEdge(el, "left") - left - 41)).toBeLessThanOrEqual(
        0.5,
      );
      control(el).focus();
      for (const animation of part(el, "label").getAnimations())
        animation.finish();
      expect(Math.abs(textEdge(el, "left") - left - 41)).toBeLessThanOrEqual(
        0.5,
      );
    });

    it("ends the text and the label before end content", () => {
      const el = mount(
        `<swell-input style="width: 240px" label="A label far too long to fit in this field">${icon("end")}</swell-input>`,
      );
      const input = control(el);
      const textRight =
        box(input).right - parseFloat(getComputedStyle(input).paddingRight);
      const end = shadowPart(el, "end");
      expect(Math.abs(box(end).left - textRight - 10)).toBeLessThanOrEqual(0.5);
      expect(box(part(el, "label")).right).toBeLessThanOrEqual(
        box(end).left + 0.5,
      );
    });

    it("puts start content on the right in RTL", () => {
      const el = mount<HTMLElement>(
        `<div dir="rtl"><swell-input label="Address">${icon("start")}</swell-input></div>`,
      ).firstElementChild as HTMLElement;
      const right = box(frame(el)).right;
      expect(
        Math.abs(right - box(host(el, "start")).right - 13),
      ).toBeLessThanOrEqual(0.5);
      expect(Math.abs(right - textEdge(el, "right") - 41)).toBeLessThanOrEqual(
        0.5,
      );
    });

    it("doesn't clip a button in end or its focus ring", () => {
      const el = mount(
        '<swell-input label="Code"><swell-button slot="end" size="small">Apply</swell-button></swell-input>',
      );
      const style = getComputedStyle(frame(el));
      expect([style.overflowX, style.overflowY]).toEqual([
        "visible",
        "visible",
      ]);
    });

    it("rounds the input's free corners with the frame, so an autofill tint keeps them", () => {
      const radius = (el: Element, corner: string) =>
        getComputedStyle(control(el)).getPropertyValue(
          `border-${corner}-radius`,
        );
      const inner = probe(
        "calc(var(--swell-border-radius) - 1px)",
        "border-top-left-radius",
      );
      const plain = mount('<swell-input label="A"></swell-input>');
      expect(radius(plain, "top-left")).toBe(inner);
      expect(radius(plain, "bottom-right")).toBe(inner);
      const both = mount(
        `<swell-input label="A">${icon("start")}${icon("end")}</swell-input>`,
      );
      expect(radius(both, "top-left")).toBe("0px");
      expect(radius(both, "bottom-right")).toBe("0px");
      const filled = mount(
        '<swell-input label="A" appearance="filled"></swell-input>',
      );
      expect(radius(filled, "top-left")).toBe(
        probe("var(--swell-border-radius)", "border-top-left-radius"),
      );
      expect(radius(filled, "bottom-left")).toBe("0px");
    });

    it("keeps no room for hidden content", () => {
      const el = mount(
        `<swell-input label="Email">${icon("end", " hidden")}</swell-input>`,
      );
      expect(getComputedStyle(control(el)).paddingRight).toBe("14px");
      expect(getComputedStyle(shadowPart(el, "end")).display).toBe("none");
    });

    it("follows content added, removed and moved after it renders", () => {
      const el = mount('<swell-input label="Address"></swell-input>');
      el.insertAdjacentHTML("afterbegin", icon("start"));
      const svg = host(el, "start");
      expect(el.querySelectorAll("input")).toHaveLength(1);
      expect(el.querySelectorAll("label")).toHaveLength(1);
      expect(getComputedStyle(control(el)).paddingLeft).toBe("10px");
      el.append(svg);
      expect(box(svg).width).toBe(18);
      expect(box(svg).right).toBeLessThanOrEqual(box(control(el)).left + 0.5);
      svg.remove();
      expect(getComputedStyle(control(el)).paddingLeft).toBe("14px");
    });

    it("keeps the host's content in a deep clone", () => {
      const el = mount(
        `<swell-input label="Address" hint="Street and number">${icon("start")}</swell-input>`,
      );
      document.body.append(el.cloneNode(true));
      const fields = document.querySelectorAll("swell-input");
      expect(fields).toHaveLength(2);
      for (const field of fields) {
        expect(field.querySelectorAll('[slot="start"]')).toHaveLength(1);
        expect(field.querySelectorAll("input, label")).toHaveLength(2);
      }
      const ids = [...document.querySelectorAll("[id]")].map((node) => node.id);
      expect(new Set(ids).size).toBe(ids.length);
    });

    it("focuses its input when an icon or the frame is clicked", async () => {
      const el = mount(
        `<swell-input label="Address">${icon("start")}</swell-input>`,
      );
      await userEvent.click(host(el, "start"), { force: true });
      expect(document.activeElement).toBe(control(el));
      control(el).blur();
      el.setAttribute("disabled", "");
      await userEvent.click(host(el, "start"), { force: true });
      expect(document.activeElement).not.toBe(control(el));
    });

    it("focuses its input when other content in end is clicked", async () => {
      const el = mount(
        '<swell-input label="Card number"><span slot="end">VISA</span></swell-input>',
      );
      await userEvent.click(host(el, "end"));
      expect(document.activeElement).toBe(control(el));
    });

    it("leaves a button in end its own click and Tab stop", async () => {
      const start = tabFromField();
      const el = mount(
        '<swell-input label="Discount code"><swell-button slot="end" type="button">Apply</swell-button></swell-input>',
      );
      const button = host(el, "end");
      const onClick = vi.fn();
      button.addEventListener("click", onClick);
      await userEvent.click(button);
      expect(onClick).toHaveBeenCalledTimes(1);
      expect(document.activeElement).not.toBe(control(el));
      start.focus();
      await userEvent.tab();
      expect(document.activeElement).toBe(control(el));
      await userEvent.tab();
      expect(document.activeElement).toBe(button);
      await userEvent.tab({ shift: true });
      expect(document.activeElement).toBe(control(el));
    });

    it("darkens the border while the pointer is over an icon", async () => {
      const el = mount(
        `<swell-input label="Address">${icon("start")}</swell-input>`,
      );
      await userEvent.hover(host(el, "start"), { force: true });
      expect(settled(el).borderTopColor).toBe(
        probe("var(--swell-field-hover-color-border)", "border-top-color"),
      );
    });
  });

  it("keeps its width when its floating label rises: the label doesn't size the field", () => {
    const host = mount(
      `<div style="display: inline-block"><swell-input label="Apartment, suite, etc. (optional)"></swell-input></div>`,
    );
    const field = host.firstElementChild as HTMLElement;
    const resting = field.getBoundingClientRect().width;
    (field.querySelector("input") as HTMLElement).focus();
    expect(field.getBoundingClientRect().width).toBe(resting);
  });

  describe("hint slot", () => {
    const HINT =
      '<span slot="hint">Did you mean <swell-link>gmail.com</swell-link>?</span>';

    it("shows the host's hint content in place of its hint text and describes the input with it", async () => {
      const el = mount(
        `<swell-input label="Email" hint="For the receipt">${HINT}</swell-input>`,
      );
      const hint = el.querySelector('[slot="hint"]') as HTMLElement;
      expect(part(el, "hint").hidden).toBe(true);
      expect(hint.id).not.toBe("");
      expect(control(el).getAttribute("aria-describedby")).toBe(hint.id);
      await expect
        .element(page.getByLabelText("Email"))
        .toHaveAccessibleDescription(/^Did you mean gmail\.com ?\?$/);
      expect(getComputedStyle(hint).fontSize).toBe("13px");
      expect(getComputedStyle(hint).color).toBe(
        probe("var(--swell-color-secondary-foreground)", "color"),
      );
      expect(hint.getBoundingClientRect().top).toBeGreaterThan(
        frame(el).getBoundingClientRect().bottom - 0.5,
      );
    });

    it("keeps its error after the host's hint", async () => {
      const el = mount(
        `<swell-input label="Email" error="Enter an email" invalid>${HINT}</swell-input>`,
      );
      const hint = el.querySelector('[slot="hint"]') as HTMLElement;
      expect(part(el, "error").getBoundingClientRect().top).toBeGreaterThan(
        hint.getBoundingClientRect().top,
      );
      await expect
        .element(page.getByLabelText("Email"))
        .toHaveAccessibleDescription(
          /^Did you mean gmail\.com ?\? Enter an email$/,
        );
    });

    it("goes back to its hint text when the host's content goes or is hidden", async () => {
      const el = mount(
        `<swell-input label="Email" hint="For the receipt">${HINT}</swell-input>`,
      );
      const hint = el.querySelector('[slot="hint"]') as HTMLElement;
      hint.hidden = true;
      await settle();
      expect(part(el, "hint").hidden).toBe(false);
      await expect
        .element(page.getByLabelText("Email"))
        .toHaveAccessibleDescription("For the receipt");
      hint.hidden = false;
      await settle();
      expect(part(el, "hint").hidden).toBe(true);
      hint.remove();
      await settle();
      expect(part(el, "hint").hidden).toBe(false);
    });
  });

  it("fills an outline field with field.outline.color.background, transparent by default", () => {
    const el = mount('<swell-input label="Email"></swell-input>');
    expect(settled(el).backgroundColor).toBe(TRANSPARENT);
    configure({ field: { outline: { color: { background: "#1b1916" } } } });
    expect(settled(el).backgroundColor).toBe("rgb(27, 25, 22)");
    const filled = mount(
      '<swell-input label="Email" appearance="filled"></swell-input>',
    );
    expect(settled(filled).backgroundColor).toBe(
      probe("var(--swell-field-color-background)"),
    );
  });
});
