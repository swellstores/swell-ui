import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import { mount, probe, tabFromField } from "../../../testing/probe.ts";
import "../button/button.ts";
import { SwellTextarea } from "./textarea.ts";

const control = (el: Element) =>
  el.querySelector("textarea") as HTMLTextAreaElement;
const part = (el: Element, name: string) =>
  el.querySelector(`.swell-textarea-${name}`) as HTMLElement;
/** The visible field: the frame in the shadow root around the native textarea. */
const frame = (el: Element) =>
  el.shadowRoot?.querySelector('[part="frame"]') as HTMLElement;

afterEach(() => {
  document.body.replaceChildren();
  configure({});
});

describe("swell-textarea", () => {
  it("takes its name from its aria-label without a label", async () => {
    mount('<swell-textarea aria-label="Note for TS-01"></swell-textarea>');
    await expect
      .element(page.getByRole("textbox", { name: "Note for TS-01" }))
      .toBeInTheDocument();
  });

  it("draws a disabled field from field.disabled, as an input does", () => {
    configure({
      field: {
        disabled: {
          opacity: 1,
          color: { background: "#101010", foreground: "#202020" },
        },
      },
    });
    const el = mount(
      '<swell-textarea label="Note" disabled>Fragile</swell-textarea>',
    );
    const style = getComputedStyle(frame(el));
    expect([
      style.opacity,
      style.backgroundImage.includes("rgb(16, 16, 16)"),
    ]).toEqual(["1", true]);
    expect(
      getComputedStyle(el.querySelector("textarea") as Element).color,
    ).toBe("rgb(32, 32, 32)");
  });

  it("is a textbox named by its label and described by its hint", async () => {
    const el = mount(
      '<swell-textarea label="Note" hint="For the courier"></swell-textarea>',
    );
    const box = page.getByRole("textbox", { name: "Note" });
    expect(box.element()).toBe(control(el));
    await expect.element(box).toHaveAccessibleDescription("For the courier");
  });

  it("takes focus with Tab and leaves with Tab", async () => {
    tabFromField();
    const el = mount('<swell-textarea label="Note"></swell-textarea>');
    const after = mount<HTMLInputElement>('<input aria-label="After">');
    await userEvent.tab();
    expect(document.activeElement).toBe(control(el));
    await userEvent.tab();
    expect(document.activeElement).toBe(after);
  });

  it("adds a line on Enter and submits nothing", async () => {
    const form = mount<HTMLFormElement>(
      '<form><swell-textarea label="Note" name="note"></swell-textarea><swell-button>Send</swell-button></form>',
    );
    const submit = vi.fn((event: Event) => event.preventDefault());
    form.addEventListener("submit", submit);
    await userEvent.type(
      page.getByLabelText("Note"),
      "Leave{Enter}at the door",
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(submit).not.toHaveBeenCalled();
    expect(new FormData(form).get("note")).toBe("Leave\nat the door");
  });

  it("takes part in its form and resets to its value attribute", async () => {
    const form = mount<HTMLFormElement>(
      '<form><swell-textarea label="Note" name="note" value="Ring twice"></swell-textarea></form>',
    );
    await userEvent.fill(page.getByLabelText("Note"), "Leave at the door");
    expect(new FormData(form).get("note")).toBe("Leave at the door");
    form.reset();
    expect(new FormData(form).get("note")).toBe("Ring twice");
  });

  it("ends its label with the optional marker", async () => {
    mount(
      '<swell-textarea label="Note" optional="(optional)"></swell-textarea>',
    );
    await expect
      .element(page.getByRole("textbox", { name: "Note (optional)" }))
      .toBeInTheDocument();
  });

  it("is 80px tall with a floating label", () => {
    const el = mount('<swell-textarea label="Note"></swell-textarea>');
    expect(el.matches(":state(floating)")).toBe(true);
    expect(frame(el).getBoundingClientRect().height).toBeCloseTo(80, 0);
  });

  it("keeps typed lines out from under the floating label", async () => {
    const el = mount('<swell-textarea label="Note"></swell-textarea>');
    await userEvent.type(
      page.getByLabelText("Note"),
      "one{Enter}two{Enter}three{Enter}four{Enter}five",
    );
    // Firefox scrolls to the caret on a later frame.
    await expect.poll(() => control(el).scrollTop).toBeGreaterThan(0);
    for (const animation of part(el, "label").getAnimations())
      animation.finish();
    expect(control(el).getBoundingClientRect().top).toBeGreaterThanOrEqual(
      part(el, "label").getBoundingClientRect().bottom,
    );
  });

  it("follows its rows", () => {
    const short = frame(mount('<swell-textarea label="A"></swell-textarea>'));
    const tall = frame(
      mount('<swell-textarea label="B" rows="4"></swell-textarea>'),
    );
    expect(
      tall.getBoundingClientRect().height -
        short.getBoundingClientRect().height,
    ).toBeCloseTo(42, 0);
  });

  it("floats its label like an input", () => {
    const el = mount('<swell-textarea label="Note"></swell-textarea>');
    const label = part(el, "label");
    const field = frame(el).getBoundingClientRect();
    const rest = label.getBoundingClientRect();
    expect((rest.top + rest.bottom) / 2 - field.top).toBeCloseTo(24, 0);
    control(el).focus();
    for (const animation of label.getAnimations()) animation.finish();
    const style = getComputedStyle(label);
    expect([style.fontSize, style.fontWeight]).toEqual(["12px", "500"]);
    expect(label.getBoundingClientRect().top - field.top).toBeCloseTo(6, 0);
    expect(style.color).toBe(
      probe("var(--swell-color-secondary-foreground)", "color"),
    );
  });

  it("keeps its raised label 2px inside a frame whose height leaves little room for its text", () => {
    configure({ font: { size: "15px" }, control: { height: "40px" } });
    const el = mount('<swell-textarea label="Note"></swell-textarea>');
    control(el).focus();
    const label = part(el, "label");
    for (const animation of label.getAnimations()) animation.finish();
    expect(
      label.getBoundingClientRect().top - frame(el).getBoundingClientRect().top,
    ).toBeGreaterThanOrEqual(1.9);
  });

  it("puts its label above at size xsmall, where a floating label has no room", () => {
    configure({ field: { label: { position: "floating" } } });
    const el = mount(
      '<swell-textarea label="Note" size="xsmall"></swell-textarea>',
    );
    expect(el.matches(":state(above)")).toBe(true);
  });

  it("raises its label to the size its text gives", () => {
    configure({ control: { font: { size: "13px" } } });
    const el = mount('<swell-textarea label="Note"></swell-textarea>');
    control(el).focus();
    const label = part(el, "label");
    for (const animation of label.getAnimations()) animation.finish();
    expect(getComputedStyle(label).fontSize).toBe("11px");
  });

  it.each([
    ["xsmall", "12px", "10px", "12px"],
    ["medium", "14px", "12px", "13px"],
    ["xlarge", "18px", "16px", "17px"],
  ])(
    "takes its measures from the text of size %s: text and side padding %s, padding above %s, label %s",
    (size, text, block, label) => {
      configure({ field: { label: { position: "above" } } });
      const el = mount(
        `<swell-textarea size="${size}" label="Note"></swell-textarea>`,
      );
      const style = getComputedStyle(control(el));
      expect([
        style.fontSize,
        style.paddingInlineStart,
        style.paddingTop,
      ]).toEqual([text, text, block]);
      expect(getComputedStyle(part(el, "label")).fontSize).toBe(label);
    },
  );

  it("shows its error while invalid and rings the field", () => {
    const el = mount(
      '<swell-textarea label="Note" error="Too long" invalid></swell-textarea>',
    );
    expect(part(el, "error").hidden).toBe(false);
    expect(part(el, "error").textContent).toBe("Too long");
    expect(control(el).getAttribute("aria-invalid")).toBe("true");
    for (const animation of frame(el).getAnimations()) animation.finish();
    expect(getComputedStyle(frame(el)).boxShadow).toContain(
      probe("var(--swell-field-invalid-color-ring)"),
    );
  });

  it("passes its limits and flags to the native control", () => {
    const el = mount<SwellTextarea>(
      '<swell-textarea label="Note" maxlength="200" minlength="2" rows="3" autocomplete="off" required readonly disabled></swell-textarea>',
    );
    const textarea = control(el);
    expect([textarea.maxLength, textarea.minLength, textarea.rows]).toEqual([
      200, 2, 3,
    ]);
    expect(textarea.autocomplete).toBe("off");
    expect([textarea.required, textarea.readOnly, textarea.disabled]).toEqual([
      true,
      true,
      true,
    ]);
    expect([el.required, el.readOnly, el.disabled]).toEqual([true, true, true]);
  });

  it("keeps the typed text in a deep clone", async () => {
    const el = mount<SwellTextarea>(
      '<swell-textarea label="Note"></swell-textarea>',
    );
    await userEvent.fill(page.getByLabelText("Note"), "typed");
    const clone = el.cloneNode(true) as SwellTextarea;
    document.body.append(clone);
    expect(clone.value).toBe("typed");
    expect(clone.querySelectorAll("textarea")).toHaveLength(1);
    expect(control(clone).id).not.toBe(control(el).id);
  });

  it("draws its placeholder at full strength, for 4.5:1", () => {
    const textarea = control(
      mount(
        '<swell-textarea placeholder="Leave at the door"></swell-textarea>',
      ),
    );
    expect(getComputedStyle(textarea, "::placeholder").opacity).toBe("1");
  });

  for (const appearance of ["outline", "filled", "underline"])
    it(`keeps the danger look on a focused invalid ${appearance} field and thickens its line`, () => {
      const el = mount(
        `<swell-textarea label="Note" appearance="${appearance}" error="Too long" invalid></swell-textarea>`,
      );
      for (const animation of frame(el).getAnimations()) animation.finish();
      const blurred = getComputedStyle(frame(el)).boxShadow;
      control(el).focus();
      for (const animation of frame(el).getAnimations()) animation.finish();
      const style = getComputedStyle(frame(el));
      const danger = probe("var(--swell-color-danger)", "border-top-color");
      expect(style.borderBottomColor).toBe(danger);
      expect(style.boxShadow).toContain(danger);
      expect(style.boxShadow).not.toBe(blurred);
      if (appearance === "outline")
        expect(style.boxShadow).toContain(
          probe("var(--swell-field-invalid-color-ring)"),
        );
    });

  it("draws its border in the focus color with a ring while focused", () => {
    const el = mount('<swell-textarea label="Note"></swell-textarea>');
    control(el).focus();
    for (const animation of frame(el).getAnimations()) animation.finish();
    const style = getComputedStyle(frame(el));
    expect(style.borderTopColor).toBe(
      probe("var(--swell-focus-color)", "border-top-color"),
    );
    expect(style.boxShadow).not.toBe("none");
  });

  it("draws a filled frame with a fill and a bottom border", () => {
    const el = mount(
      '<swell-textarea label="Note" appearance="filled"></swell-textarea>',
    );
    const style = getComputedStyle(frame(el));
    expect([style.borderTopWidth, style.borderBottomWidth]).toEqual([
      "0px",
      "1px",
    ]);
    expect(style.backgroundColor).toBe(
      probe("var(--swell-field-color-background)"),
    );
  });

  it("resizes vertically only", () => {
    const el = mount('<swell-textarea label="Note"></swell-textarea>');
    expect(getComputedStyle(control(el)).resize).toBe("vertical");
  });

  it("keeps its width when its floating label rises: the label doesn't size the field", () => {
    const host = mount(
      `<div style="display: inline-block"><swell-textarea label="Apartment, suite, etc. (optional)"></swell-textarea></div>`,
    );
    const field = host.firstElementChild as HTMLElement;
    const resting = field.getBoundingClientRect().width;
    (field.querySelector("textarea") as HTMLElement).focus();
    expect(field.getBoundingClientRect().width).toBe(resting);
  });

  it("shows the host's hint content in place of its hint text", async () => {
    mount(
      '<swell-textarea label="Note" hint="For the courier"><span slot="hint">Up to <b>200</b> characters</span></swell-textarea>',
    );
    await expect
      .element(page.getByLabelText("Note"))
      .toHaveAccessibleDescription("Up to 200 characters");
  });

  it("fills an outline field with field.outline.color.background", () => {
    configure({ field: { outline: { color: { background: "#1b1916" } } } });
    const el = mount('<swell-textarea label="Note"></swell-textarea>');
    const frame = el.shadowRoot?.querySelector('[part="frame"]') as Element;
    expect(getComputedStyle(frame).backgroundColor).toBe("rgb(27, 25, 22)");
  });

  it("hides its placeholder while the label rests on it, and shows it on focus", () => {
    const el = mount(
      '<swell-textarea label="Note" placeholder="Leave at the door"></swell-textarea>',
    );
    const control = el.querySelector("textarea") as HTMLTextAreaElement;
    expect(getComputedStyle(control, "::placeholder").opacity).toBe("0");
    control.focus();
    expect(getComputedStyle(control, "::placeholder").opacity).toBe("1");
  });
});
