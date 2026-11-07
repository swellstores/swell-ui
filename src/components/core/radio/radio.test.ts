import { afterEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import { mount } from "../../../testing/probe.ts";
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
});
