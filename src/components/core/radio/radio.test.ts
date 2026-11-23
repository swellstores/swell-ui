import { afterEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import { mount, tabFromField } from "../../../testing/probe.ts";
import "../input/input.ts";
import { SwellRadio } from "./radio.ts";
import type { SwellRadioOption } from "./radio-option.ts";

const DELIVERY = `
  <swell-radio label="Delivery" name="shipping" value="standard">
    <swell-radio-option value="standard" hint="5–7 days">Standard<span slot="end">$5.00</span></swell-radio-option>
    <swell-radio-option value="express">Express<span slot="end">$12.00</span></swell-radio-option>
    <swell-radio-option value="overnight" disabled>Overnight</swell-radio-option>
  </swell-radio>`;

const options = (group: Element) => [
  ...group.querySelectorAll<SwellRadioOption>("swell-radio-option"),
];
const radio = (option: Element) =>
  option.shadowRoot?.querySelector(".radio") as HTMLElement;
const described = (element: Element) =>
  (element.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .filter(Boolean)
    .map(
      (id) =>
        (element.getRootNode() as ShadowRoot).getElementById(id)?.textContent,
    );

/** Records the input and change events of a group. */
function record(group: Element): string[] {
  const events: string[] = [];
  group.addEventListener("input", () => events.push("input"));
  group.addEventListener("change", () => events.push("change"));
  return events;
}

/** The browser's message for a required radio without a choice. */
function nativeMessage(): string {
  const form = document.createElement("form");
  const probe = document.createElement("input");
  probe.type = "radio";
  probe.name = "probe";
  probe.required = true;
  form.append(probe);
  return probe.validationMessage;
}

afterEach(() => {
  document.body.replaceChildren();
  configure({});
});

describe("swell-radio", () => {
  it("keeps radio.label.gap between its label and its options, field.label.gap by default", () => {
    const group = mount(DELIVERY);
    const space = () =>
      (
        group.shadowRoot?.querySelector(".options") as Element
      ).getBoundingClientRect().top -
      (
        group.shadowRoot?.querySelector(".label") as Element
      ).getBoundingClientRect().bottom;
    configure({ field: { label: { gap: "10px" } } });
    expect(space()).toBeCloseTo(10, 1);
    configure({
      field: { label: { gap: "10px" } },
      components: { radio: { label: { gap: "13px" } } },
    });
    expect(space()).toBeCloseTo(13, 1);
  });

  it("is a radio group named by its label", async () => {
    mount(DELIVERY);
    await expect
      .element(page.getByRole("radiogroup", { name: "Delivery" }))
      .toBeInTheDocument();
    const standard = page.getByRole("radio", { name: "Standard $5.00" });
    await expect.element(standard).toHaveAttribute("aria-checked", "true");
    await expect.element(standard).toHaveAttribute("aria-posinset", "1");
    await expect.element(standard).toHaveAttribute("aria-setsize", "3");
    expect(described(standard.element())).toEqual(["5–7 days"]);
    const express = page.getByRole("radio", { name: "Express $12.00" });
    await expect.element(express).toHaveAttribute("aria-checked", "false");
    await expect.element(express).not.toHaveAttribute("aria-describedby");
    await expect
      .element(page.getByRole("radio", { name: "Overnight" }))
      .toHaveAttribute("aria-disabled", "true");
  });

  it("leaves the start content out of the option's name", async () => {
    mount(`
      <swell-radio label="Payment" value="card">
        <swell-radio-option value="card"><img slot="start" alt="Visa" src="data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='20' height='14'/>">Card</swell-radio-option>
      </swell-radio>`);
    await expect
      .element(page.getByRole("radio", { name: "Card", exact: true }))
      .toBeInTheDocument();
  });

  it("takes its name from aria-label without a label", async () => {
    mount(`
      <swell-radio aria-label="Ship to" value="home">
        <swell-radio-option value="home">Home</swell-radio-option>
      </swell-radio>`);
    await expect
      .element(page.getByRole("radiogroup", { name: "Ship to" }))
      .toBeInTheDocument();
  });

  it("chooses on click when its options were defined before it", async () => {
    const group = mount<SwellRadio>(`
      <swell-radio-early label="Delivery" value="standard">
        <swell-radio-option value="standard">Standard</swell-radio-option>
        <swell-radio-option value="express">Express</swell-radio-option>
      </swell-radio-early>`);
    customElements.define("swell-radio-early", class extends SwellRadio {});
    await userEvent.click(page.getByRole("radio", { name: "Express" }));
    expect(group.value).toBe("express");
    const [standard] = options(group);
    (standard as SwellRadioOption).disabled = true;
    expect(radio(standard as Element).getAttribute("aria-disabled")).toBe(
      "true",
    );
  });

  it("chooses nothing for an option with an empty value until the user does", async () => {
    const form = mount<HTMLFormElement>(`
      <form><swell-radio label="Preference" name="pref" required>
        <swell-radio-option value="">No preference</swell-radio-option>
        <swell-radio-option value="fast">Fastest</swell-radio-option>
      </swell-radio></form>`);
    const group = form.querySelector("swell-radio") as SwellRadio;
    expect(options(group)[0]?.checked).toBe(false);
    expect(new FormData(form).has("pref")).toBe(false);
    expect(group.validity.valueMissing).toBe(true);
    await userEvent.click(page.getByRole("radio", { name: "No preference" }));
    expect(options(group)[0]?.checked).toBe(true);
    expect(new FormData(form).get("pref")).toBe("");
    expect(group.validity.valueMissing).toBe(false);
  });

  it("chooses an option on click, firing input then change once", async () => {
    const group = mount<SwellRadio>(DELIVERY);
    const [standard, express] = options(group);
    const events = record(group);
    await userEvent.click(page.getByRole("radio", { name: "Express $12.00" }));
    expect(group.value).toBe("express");
    expect(express?.checked).toBe(true);
    expect(standard?.checked).toBe(false);
    expect(radio(standard as Element).getAttribute("aria-checked")).toBe(
      "false",
    );
    expect(events).toEqual(["input", "change"]);
    await userEvent.click(page.getByRole("radio", { name: "Express $12.00" }));
    expect(events).toHaveLength(2);
  });

  it("fires nothing for a click in the details of the chosen option", async () => {
    const group = mount<SwellRadio>(`
      <swell-radio label="Payment" name="payment" value="card">
        <swell-radio-option value="card">Card<input slot="details" aria-label="Card number"></swell-radio-option>
        <swell-radio-option value="paypal">PayPal</swell-radio-option>
      </swell-radio>`);
    const events = record(group);
    await userEvent.click(page.getByLabelText("Card number"));
    expect(group.value).toBe("card");
    expect(events).toEqual([]);
  });

  it("follows its value property without events", () => {
    const group = mount<SwellRadio>(DELIVERY);
    const [standard, express] = options(group);
    const events = record(group);
    group.value = "express";
    expect(express?.checked).toBe(true);
    expect(standard?.checked).toBe(false);
    group.value = "none";
    expect(options(group).some((option) => option.checked)).toBe(false);
    expect(events).toEqual([]);
  });

  it("takes part in its form", async () => {
    const form = mount<HTMLFormElement>(`<form>${DELIVERY}</form>`);
    const group = form.querySelector("swell-radio") as SwellRadio;
    expect(group.form).toBe(form);
    expect(new FormData(form).get("shipping")).toBe("standard");
    await userEvent.click(page.getByRole("radio", { name: "Express $12.00" }));
    expect(new FormData(form).get("shipping")).toBe("express");
    form.reset();
    expect(group.value).toBe("standard");
    expect(new FormData(form).get("shipping")).toBe("standard");
  });

  it("blocks the submit while required and empty, with the browser's message", () => {
    const form = mount<HTMLFormElement>(`
      <form><swell-radio label="Delivery" name="shipping" required>
        <swell-radio-option value="standard">Standard</swell-radio-option>
      </swell-radio></form>`);
    const group = form.querySelector("swell-radio") as SwellRadio;
    expect(form.checkValidity()).toBe(false);
    expect(group.validity.valueMissing).toBe(true);
    expect(group.validationMessage).toBe(nativeMessage());
    expect(group.validationMessage).not.toBe("");
    group.value = "standard";
    expect(form.checkValidity()).toBe(true);
  });

  it("is disabled by a disabled fieldset", async () => {
    const form = mount<HTMLFormElement>(
      `<form><fieldset disabled>${DELIVERY}</fieldset></form>`,
    );
    const group = form.querySelector("swell-radio") as SwellRadio;
    for (const option of options(group))
      expect(radio(option).getAttribute("aria-disabled")).toBe("true");
    await userEvent.click(page.getByRole("radio", { name: "Express $12.00" }), {
      force: true,
    });
    expect(group.value).toBe("standard");
    expect(new FormData(form).has("shipping")).toBe(false);
  });

  it("is disabled by its own attribute", async () => {
    const form = mount<HTMLFormElement>(`<form>${DELIVERY}</form>`);
    const group = form.querySelector("swell-radio") as SwellRadio;
    group.disabled = true;
    for (const option of options(group))
      expect(radio(option).getAttribute("aria-disabled")).toBe("true");
    await userEvent.click(page.getByRole("radio", { name: "Express $12.00" }), {
      force: true,
    });
    expect(group.value).toBe("standard");
    expect(new FormData(form).has("shipping")).toBe(false);
    group.disabled = false;
    expect(
      radio(options(group)[1] as Element).hasAttribute("aria-disabled"),
    ).toBe(false);
  });

  it("shows the error and marks the group while invalid", async () => {
    const group = mount<SwellRadio>(`
      <swell-radio label="Delivery" hint="Arrives in a box" error="Choose a delivery method" invalid>
        <swell-radio-option value="standard">Standard</swell-radio-option>
      </swell-radio>`);
    const element = page.getByRole("radiogroup", { name: "Delivery" });
    await expect.element(element).toHaveAttribute("aria-invalid", "true");
    expect(described(element.element())).toEqual([
      "Arrives in a box",
      "Choose a delivery method",
    ]);
    await expect
      .element(page.getByText("Choose a delivery method"))
      .toBeVisible();
    group.invalid = false;
    await expect.element(element).not.toHaveAttribute("aria-invalid");
    expect(described(element.element())).toEqual(["Arrives in a box"]);
  });

  it("keeps properties set before it was defined", () => {
    const group = document.createElement("swell-radio-later") as SwellRadio;
    group.value = "express";
    group.disabled = true;
    group.innerHTML = `
      <swell-radio-option value="standard">Standard</swell-radio-option>
      <swell-radio-option value="express">Express</swell-radio-option>`;
    document.body.append(group);
    customElements.define("swell-radio-later", class extends SwellRadio {});
    expect(group.value).toBe("express");
    expect(group.hasAttribute("disabled")).toBe(true);
    expect(options(group)[1]?.checked).toBe(true);
  });

  it("restores its state from the browser", () => {
    const group = mount<SwellRadio>(DELIVERY);
    group.formStateRestoreCallback("express");
    expect(group.value).toBe("express");
    expect(options(group)[1]?.checked).toBe(true);
  });

  it("checks an option that appears after the value", () => {
    const form = mount<HTMLFormElement>(`
      <form><swell-radio label="Delivery" name="shipping" value="express">
        <swell-radio-option value="standard">Standard</swell-radio-option>
      </swell-radio></form>`);
    const group = form.querySelector("swell-radio") as SwellRadio;
    expect(new FormData(form).has("shipping")).toBe(false);
    const express = document.createElement("swell-radio-option");
    express.setAttribute("value", "express");
    express.textContent = "Express";
    group.append(express);
    expect(express.checked).toBe(true);
    expect(new FormData(form).get("shipping")).toBe("express");
  });

  it("keeps its value when the chosen option is removed", () => {
    const form = mount<HTMLFormElement>(`<form>${DELIVERY}</form>`);
    const group = form.querySelector("swell-radio") as SwellRadio;
    group.required = true;
    group.value = "express";
    options(group)[1]?.remove();
    expect(group.value).toBe("express");
    expect(new FormData(form).has("shipping")).toBe(false);
    expect(group.validity.valueMissing).toBe(true);
    expect(radio(options(group)[0] as Element).tabIndex).toBe(0);
  });

  it("checks only the first of two options with the same value", () => {
    const group = mount<SwellRadio>(`
      <swell-radio label="Delivery" value="a">
        <swell-radio-option value="a">First</swell-radio-option>
        <swell-radio-option value="a">Second</swell-radio-option>
      </swell-radio>`);
    const [first, second] = options(group);
    expect([first?.checked, second?.checked]).toEqual([true, false]);
    expect([
      radio(first as Element).tabIndex,
      radio(second as Element).tabIndex,
    ]).toEqual([0, -1]);
  });

  describe("keyboard", () => {
    const after = () => mount<HTMLInputElement>('<input aria-label="After">');
    const PAYMENT = `
      <swell-radio label="Payment" name="payment" value="card">
        <swell-radio-option value="card">Card<div slot="details"><swell-input label="Card number"></swell-input></div></swell-radio-option>
        <swell-radio-option value="paypal">PayPal</swell-radio-option>
      </swell-radio>`;

    it("is one Tab stop, on the chosen option", async () => {
      tabFromField();
      const group = mount<SwellRadio>(DELIVERY);
      const next = after();
      group.value = "express";
      await userEvent.tab();
      expect(document.activeElement).toBe(options(group)[1]);
      await userEvent.tab();
      expect(document.activeElement).toBe(next);
    });

    it("stops on the first enabled option when nothing is chosen", async () => {
      tabFromField();
      const group = mount<SwellRadio>(`
        <swell-radio label="Delivery">
          <swell-radio-option value="a" disabled>A</swell-radio-option>
          <swell-radio-option value="b">B</swell-radio-option>
        </swell-radio>`);
      await userEvent.tab();
      expect(document.activeElement).toBe(options(group)[1]);
    });

    it("moves with the arrows, choosing and wrapping, past disabled options", async () => {
      tabFromField();
      const group = mount<SwellRadio>(DELIVERY);
      const [standard, express] = options(group);
      const events = record(group);
      await userEvent.tab();
      expect(document.activeElement).toBe(standard);
      const moves: [string, string, Element | undefined][] = [
        ["{ArrowDown}", "express", express],
        ["{ArrowRight}", "standard", standard],
        ["{ArrowUp}", "express", express],
        ["{ArrowLeft}", "standard", standard],
      ];
      for (const [key, value, focused] of moves) {
        await userEvent.keyboard(key);
        expect(group.value).toBe(value);
        expect(document.activeElement).toBe(focused);
      }
      expect(events).toEqual(
        Array.from({ length: 4 }, () => ["input", "change"]).flat(),
      );
    });

    it("swaps left and right in a right-to-left group", async () => {
      tabFromField();
      const group = mount<SwellRadio>(
        DELIVERY.replace("<swell-radio ", '<swell-radio dir="rtl" '),
      );
      await userEvent.tab();
      await userEvent.keyboard("{ArrowLeft}");
      expect(group.value).toBe("express");
      await userEvent.keyboard("{ArrowRight}");
      expect(group.value).toBe("standard");
    });

    it("chooses the focused option with Space", async () => {
      tabFromField();
      const group = mount<SwellRadio>(
        DELIVERY.replace(' value="standard">', ">"),
      );
      const events = record(group);
      await userEvent.tab();
      expect(group.value).toBe("");
      await userEvent.keyboard(" ");
      expect(group.value).toBe("standard");
      expect(events).toEqual(["input", "change"]);
    });

    it("leaves arrows with a modifier to the browser", async () => {
      tabFromField();
      const group = mount<SwellRadio>(DELIVERY);
      await userEvent.tab();
      await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
      expect(group.value).toBe("standard");
    });

    it("goes from the chosen option into its details and on out of the group", async () => {
      tabFromField();
      const group = mount<SwellRadio>(PAYMENT);
      const next = after();
      const card = options(group)[0];
      const field = group.querySelector("input") as HTMLInputElement;
      await userEvent.tab();
      expect(document.activeElement).toBe(card);
      await userEvent.tab();
      expect(document.activeElement).toBe(field);
      await userEvent.tab();
      expect(document.activeElement).toBe(next);
      await userEvent.tab({ shift: true });
      expect(document.activeElement).toBe(field);
      await userEvent.tab({ shift: true });
      expect(document.activeElement).toBe(card);
    });

    it("keeps arrows typed in a field of the details in the field", async () => {
      const group = mount<SwellRadio>(PAYMENT);
      const field = group.querySelector("input") as HTMLInputElement;
      field.focus();
      await userEvent.keyboard("4242{ArrowLeft}{ArrowDown}");
      expect(group.value).toBe("card");
      expect(field.value).toBe("4242");
      expect(document.activeElement).toBe(field);
    });

    it("keeps the radio group's keys in the segmented appearance", async () => {
      tabFromField();
      const group = mount<SwellRadio>(
        DELIVERY.replace(
          "<swell-radio ",
          '<swell-radio appearance="segmented" ',
        ),
      );
      const next = after();
      const [standard, express] = options(group);
      await userEvent.tab();
      expect(document.activeElement).toBe(standard);
      await userEvent.keyboard("{ArrowRight}");
      expect(group.value).toBe("express");
      expect(document.activeElement).toBe(express);
      await userEvent.tab();
      expect(document.activeElement).toBe(next);
    });

    it("gives focus() to its tab stop: the chosen option, else the first enabled one", () => {
      const group = mount<SwellRadio>(
        DELIVERY.replace('value="standard">', 'value="express">'),
      );
      group.focus();
      expect(document.activeElement).toBe(options(group)[1]);
      const none = mount<SwellRadio>(
        DELIVERY.replace(' value="standard">', ">").replace(
          '<swell-radio-option value="standard"',
          '<swell-radio-option disabled value="standard"',
        ),
      );
      none.focus();
      expect(document.activeElement).toBe(options(none)[1]);
      const disabled = mount<SwellRadio>(
        DELIVERY.replace("<swell-radio ", "<swell-radio disabled "),
      );
      disabled.focus();
      expect(disabled.contains(document.activeElement)).toBe(false);
    });

    it("skips a disabled group", async () => {
      tabFromField();
      mount(DELIVERY.replace("<swell-radio ", "<swell-radio disabled "));
      const next = after();
      await userEvent.tab();
      expect(document.activeElement).toBe(next);
    });

    it("keeps the outer choice when a group inside the details changes", async () => {
      const group = mount<SwellRadio>(`
        <swell-radio label="Payment" value="card">
          <swell-radio-option value="card">Card
            <swell-radio slot="details" label="Plan" value="monthly">
              <swell-radio-option value="monthly">Monthly</swell-radio-option>
              <swell-radio-option value="yearly">Yearly</swell-radio-option>
            </swell-radio>
          </swell-radio-option>
          <swell-radio-option value="paypal">PayPal</swell-radio-option>
          <swell-radio-option value="bank">Bank transfer</swell-radio-option>
        </swell-radio>`);
      const inner = group.querySelector(
        "swell-radio swell-radio",
      ) as SwellRadio;
      options(inner)[0]?.focus();
      await userEvent.keyboard("{ArrowDown}");
      expect(inner.value).toBe("yearly");
      expect(group.value).toBe("card");
      expect(document.activeElement).toBe(options(inner)[1]);
      await userEvent.keyboard("{ArrowUp}");
      expect(inner.value).toBe("monthly");
      expect(group.value).toBe("card");
      await userEvent.click(page.getByRole("radio", { name: "Monthly" }));
      expect(inner.value).toBe("monthly");
      expect(group.value).toBe("card");
    });
  });
});
