import { afterEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import { mount } from "../../../testing/probe.ts";
import { SwellSelect } from "./select.ts";
import type { SwellSelectOption } from "./select-option.ts";

const FLAG =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='20' height='14'><rect width='20' height='14' fill='%233a66f5'/></svg>";

const COUNTRY = `
  <swell-select label="Country" name="country" value="US" placeholder="Select a country">
    <swell-select-option value="US"><img slot="start" src="${FLAG}" alt="">United States</swell-select-option>
    <swell-select-option value="CA" hint="Duties included">Canada</swell-select-option>
    <swell-select-option value="MX" disabled>Mexico</swell-select-option>
  </swell-select>`;

const options = (select: Element) => [
  ...select.querySelectorAll<SwellSelectOption>("swell-select-option"),
];
const part = (element: Element, name: string) =>
  element.shadowRoot?.querySelector(`.${name}`) as HTMLElement;
const described = (element: Element) =>
  (element.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .filter(Boolean)
    .map(
      (id) =>
        (element.getRootNode() as ShadowRoot).getElementById(id)?.textContent,
    );
const combobox = () => page.getByRole("combobox", { name: "Country" });
const isOpen = (select: Element) =>
  part(select, "list").matches(":popover-open");

/** Records the input and change events of a select. */
function record(select: Element): string[] {
  const events: string[] = [];
  select.addEventListener("input", () => events.push("input"));
  select.addEventListener("change", () => events.push("change"));
  return events;
}

/** The browser's message for a required select without a choice. */
function nativeMessage(): string {
  const form = document.createElement("form");
  const probe = document.createElement("select");
  probe.required = true;
  form.append(probe);
  return probe.validationMessage;
}

afterEach(() => {
  document.body.replaceChildren();
  configure({});
});

describe("swell-select", () => {
  it("is a combobox named by its label that shows the chosen option", async () => {
    const select = mount<SwellSelect>(COUNTRY);
    await expect.element(combobox()).toHaveAttribute("aria-expanded", "false");
    await expect
      .element(combobox())
      .toHaveAttribute("aria-haspopup", "listbox");
    expect(part(select, "text").textContent).toBe("United States");
    expect(part(select, "placeholder").hidden).toBe(true);
    const start = part(select, "start");
    expect(start.querySelector("img")).not.toBeNull();
    expect(start.getAttribute("aria-hidden")).toBe("true");
  });

  it("shows the placeholder while nothing is chosen", () => {
    const select = mount<SwellSelect>(COUNTRY.replace(' value="US"', ""));
    expect(part(select, "placeholder").hidden).toBe(false);
    expect(part(select, "placeholder").textContent).toBe("Select a country");
    expect(part(select, "value").hidden).toBe(true);
    expect(select.matches(":state(empty)")).toBe(true);
  });

  it("opens its list on click and chooses an option, firing input then change once", async () => {
    const select = mount<SwellSelect>(COUNTRY);
    const events = record(select);
    await userEvent.click(combobox());
    await expect.element(combobox()).toHaveAttribute("aria-expanded", "true");
    await expect
      .element(page.getByRole("listbox", { name: "Country" }))
      .toBeVisible();
    const canada = page.getByRole("option", {
      name: "Canada Duties included",
    });
    await userEvent.click(canada);
    expect(select.value).toBe("CA");
    const [united, canadian] = options(select);
    expect(canadian?.selected).toBe(true);
    expect(canadian?.getAttribute("aria-selected")).toBe("true");
    expect(united?.getAttribute("aria-selected")).toBe("false");
    expect(isOpen(select)).toBe(false);
    expect(part(select, "text").textContent).toBe("Canada");
    expect(events).toEqual(["input", "change"]);
    await userEvent.click(combobox());
    await userEvent.click(
      page.getByRole("option", { name: "Canada Duties included" }),
    );
    expect(events).toHaveLength(2);
  });

  it("ignores a click on a disabled option", async () => {
    const select = mount<SwellSelect>(COUNTRY);
    await userEvent.click(combobox());
    const mexico = options(select)[2] as SwellSelectOption;
    expect(mexico.getAttribute("aria-disabled")).toBe("true");
    await userEvent.click(mexico, { force: true });
    expect(select.value).toBe("US");
    expect(isOpen(select)).toBe(true);
  });

  it("follows its value property without events", () => {
    const select = mount<SwellSelect>(COUNTRY);
    const events = record(select);
    select.value = "CA";
    expect(part(select, "text").textContent).toBe("Canada");
    select.value = "none";
    expect(part(select, "placeholder").hidden).toBe(false);
    expect(events).toEqual([]);
  });

  it("takes part in its form", async () => {
    const form = mount<HTMLFormElement>(`<form>${COUNTRY}</form>`);
    const select = form.querySelector("swell-select") as SwellSelect;
    expect(select.form).toBe(form);
    expect(new FormData(form).get("country")).toBe("US");
    await userEvent.click(combobox());
    await userEvent.click(
      page.getByRole("option", { name: "Canada Duties included" }),
    );
    expect(new FormData(form).get("country")).toBe("CA");
    form.reset();
    expect(select.value).toBe("US");
    expect(new FormData(form).get("country")).toBe("US");
  });

  it("blocks the submit while required and empty, with the browser's message", () => {
    const form = mount<HTMLFormElement>(
      `<form>${COUNTRY.replace(' value="US"', " required")}</form>`,
    );
    const select = form.querySelector("swell-select") as SwellSelect;
    expect(form.checkValidity()).toBe(false);
    expect(select.validity.valueMissing).toBe(true);
    expect(select.validationMessage).toBe(nativeMessage());
    expect(select.validationMessage).not.toBe("");
    select.value = "CA";
    expect(form.checkValidity()).toBe(true);
  });

  it("is disabled by a disabled fieldset", async () => {
    const form = mount<HTMLFormElement>(
      `<form><fieldset disabled>${COUNTRY}</fieldset></form>`,
    );
    const select = form.querySelector("swell-select") as SwellSelect;
    const field = part(select, "field");
    expect(field.getAttribute("aria-disabled")).toBe("true");
    expect(field.hasAttribute("tabindex")).toBe(false);
    await userEvent.click(field, { force: true });
    expect(isOpen(select)).toBe(false);
    expect(new FormData(form).has("country")).toBe(false);
  });

  it("is disabled by its own attribute", async () => {
    const form = mount<HTMLFormElement>(`<form>${COUNTRY}</form>`);
    const select = form.querySelector("swell-select") as SwellSelect;
    select.disabled = true;
    const field = part(select, "field");
    expect(field.getAttribute("aria-disabled")).toBe("true");
    await userEvent.click(field, { force: true });
    expect(isOpen(select)).toBe(false);
    expect(new FormData(form).has("country")).toBe(false);
    select.disabled = false;
    expect(field.tabIndex).toBe(0);
  });

  it("shows the error and marks the field while invalid", async () => {
    const select = mount<SwellSelect>(
      COUNTRY.replace(
        'label="Country"',
        'label="Country" hint="Where we ship" error="Choose a country" invalid',
      ),
    );
    await expect.element(combobox()).toHaveAttribute("aria-invalid", "true");
    expect(described(part(select, "field"))).toEqual([
      "Where we ship",
      "Choose a country",
    ]);
    select.invalid = false;
    await expect.element(combobox()).not.toHaveAttribute("aria-invalid");
    expect(described(part(select, "field"))).toEqual(["Where we ship"]);
  });

  it("takes its name from aria-label without a label", async () => {
    mount(COUNTRY.replace('label="Country"', 'aria-label="Country"'));
    await expect.element(combobox()).toBeInTheDocument();
    await userEvent.click(combobox());
    await expect
      .element(page.getByRole("listbox", { name: "Country" }))
      .toBeVisible();
  });

  it("keeps properties set before it was defined", () => {
    const select = document.createElement("swell-select-later") as SwellSelect;
    select.value = "CA";
    select.disabled = true;
    select.innerHTML = `
      <swell-select-option value="US">United States</swell-select-option>
      <swell-select-option value="CA">Canada</swell-select-option>`;
    document.body.append(select);
    customElements.define("swell-select-later", class extends SwellSelect {});
    expect(select.value).toBe("CA");
    expect(select.hasAttribute("disabled")).toBe(true);
    expect(part(select, "text").textContent).toBe("Canada");
  });

  it("restores its state from the browser", () => {
    const select = mount<SwellSelect>(COUNTRY);
    select.formStateRestoreCallback("CA");
    expect(select.value).toBe("CA");
    expect(options(select)[1]?.selected).toBe(true);
  });

  it("shows an option that appears after the value", () => {
    const select = mount<SwellSelect>(`
      <swell-select label="Country" value="CA">
        <swell-select-option value="US">United States</swell-select-option>
      </swell-select>`);
    expect(part(select, "value").hidden).toBe(true);
    const canada = document.createElement("swell-select-option");
    canada.setAttribute("value", "CA");
    canada.textContent = "Canada";
    select.append(canada);
    expect(part(select, "text").textContent).toBe("Canada");
    expect(canada.selected).toBe(true);
  });

  it("chooses on click when its options were defined before it", async () => {
    const select = mount<SwellSelect>(`
      <swell-select-early label="Country" value="US">
        <swell-select-option value="US">United States</swell-select-option>
        <swell-select-option value="CA">Canada</swell-select-option>
      </swell-select-early>`);
    customElements.define("swell-select-early", class extends SwellSelect {});
    await userEvent.click(combobox());
    await userEvent.click(page.getByRole("option", { name: "Canada" }));
    expect(select.value).toBe("CA");
    const [united] = options(select);
    (united as SwellSelectOption).disabled = true;
    expect(united?.getAttribute("aria-disabled")).toBe("true");
  });

  it("follows the text of the chosen option", async () => {
    const select = mount<SwellSelect>(COUNTRY);
    select.value = "CA";
    (options(select)[1] as SwellSelectOption).textContent = "Kanada";
    await new Promise((resolve) => setTimeout(resolve));
    expect(part(select, "text").textContent).toBe("Kanada");
  });

  it("takes the label of an option without a value as its value", () => {
    const select = mount<SwellSelect>(`
      <swell-select label="Size" value="Large">
        <swell-select-option>Small</swell-select-option>
        <swell-select-option> Large </swell-select-option>
      </swell-select>`);
    expect(options(select)[1]?.value).toBe("Large");
    expect(part(select, "text").textContent).toBe("Large");
  });
});
