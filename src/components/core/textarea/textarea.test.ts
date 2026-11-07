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

afterEach(() => {
  document.body.replaceChildren();
  configure({});
});

describe("swell-textarea", () => {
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

  it("is 80px tall with a floating label", () => {
    const el = mount('<swell-textarea label="Note"></swell-textarea>');
    expect(el.matches(":state(floating)")).toBe(true);
    expect(control(el).getBoundingClientRect().height).toBeCloseTo(80, 0);
  });

  it("follows its rows", () => {
    const short = control(mount('<swell-textarea label="A"></swell-textarea>'));
    const tall = control(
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
    const field = control(el).getBoundingClientRect();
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

  it("shows its error while invalid and rings the field", () => {
    const el = mount(
      '<swell-textarea label="Note" error="Too long" invalid></swell-textarea>',
    );
    expect(part(el, "error").hidden).toBe(false);
    expect(part(el, "error").textContent).toBe("Too long");
    expect(control(el).getAttribute("aria-invalid")).toBe("true");
    for (const animation of control(el).getAnimations()) animation.finish();
    expect(getComputedStyle(control(el)).boxShadow).toContain(
      probe("color-mix(in srgb, var(--swell-color-danger) 9%, transparent)"),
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

  it("resizes vertically only", () => {
    const el = mount('<swell-textarea label="Note"></swell-textarea>');
    expect(getComputedStyle(control(el)).resize).toBe("vertical");
  });
});
