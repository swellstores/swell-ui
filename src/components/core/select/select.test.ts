import { afterEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import {
  emulatesForcedColors,
  inForcedColors,
  mount,
  probe,
  tabFromField,
} from "../../../testing/probe.ts";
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
/** Finishes the list's entrance, so its box is measured at rest. */
const rest = (select: Element) => {
  for (const animation of part(select, "list").getAnimations())
    animation.finish();
};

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

  it("draws a disabled field from field.disabled, after its appearance", () => {
    configure({
      field: {
        disabled: {
          opacity: 1,
          color: { background: "#101010", foreground: "#202020" },
        },
      },
    });
    const select = mount<SwellSelect>(COUNTRY);
    select.disabled = true;
    const style = getComputedStyle(part(select, "field"));
    expect([
      style.opacity,
      style.backgroundImage.includes("rgb(16, 16, 16)"),
      style.color,
    ]).toEqual(["1", true, "rgb(32, 32, 32)"]);
  });

  it("draws its chevron in select.chevron.color.accent", () => {
    configure({
      components: { select: { chevron: { color: { accent: "#303030" } } } },
    });
    const select = mount<SwellSelect>(COUNTRY);
    expect(getComputedStyle(part(select, "chevron")).color).toBe(
      "rgb(48, 48, 48)",
    );
  });

  it("gives a focused invalid field the focus ring of a valid one with field.invalid.focus at focus", () => {
    configure({
      field: {
        invalid: { focus: "focus" },
        focus: { color: { ring: "#101010" } },
      },
    });
    const select = mount<SwellSelect>(
      COUNTRY.replace('label="Country"', 'label="Country" invalid'),
    );
    const field = part(select, "field");
    field.focus();
    for (const animation of field.getAnimations()) animation.finish();
    const style = getComputedStyle(field);
    expect(style.boxShadow).toContain("rgb(16, 16, 16)");
    expect(style.boxShadow).not.toContain("inset");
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

  describe("optional marker", () => {
    it("ends the label with the marker, which joins the select's name", async () => {
      const select = mount(
        COUNTRY.replace(
          'label="Country"',
          'label="Country" optional="(optional)"',
        ),
      );
      expect(part(select, "optional").textContent).toBe(" (optional)");
      await expect
        .element(page.getByRole("combobox", { name: "Country (optional)" }))
        .toBeInTheDocument();
      select.removeAttribute("optional");
      expect(part(select, "optional")).toBeNull();
    });

    it("draws the marker quiet, at the body weight above the field and at the label's weight while raised", () => {
      const select = mount(
        COUNTRY.replace(
          'label="Country"',
          'label="Country" optional="(optional)"',
        ),
      );
      for (const animation of part(select, "label").getAnimations())
        animation.finish();
      const raised = getComputedStyle(part(select, "optional"));
      expect(raised.fontWeight).toBe("500");
      expect(raised.color).toBe(
        probe("var(--swell-color-secondary-foreground)", "color"),
      );
      configure({ field: { label: { position: "above" } } });
      expect(getComputedStyle(part(select, "optional")).fontWeight).toBe("400");
    });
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
    await new Promise((resolve) => setTimeout(resolve));
    select.value = "CA";
    (options(select)[1] as SwellSelectOption).textContent = "Kanada";
    await new Promise((resolve) => setTimeout(resolve));
    expect(part(select, "text").textContent).toBe("Kanada");
  });

  it("chooses an option whose text becomes the chosen value", async () => {
    const select = mount<SwellSelect>(
      '<swell-select label="Country"><swell-select-option>Canada</swell-select-option><swell-select-option>Kanada</swell-select-option></swell-select>',
    );
    await new Promise((resolve) => setTimeout(resolve));
    select.value = "Germany";
    expect(part(select, "value").hidden).toBe(true);
    (options(select)[1]?.firstChild as Text).data = "Germany";
    await new Promise((resolve) => setTimeout(resolve));
    expect(part(select, "text").textContent).toBe("Germany");
    expect(options(select)[1]?.getAttribute("aria-selected")).toBe("true");
  });

  it("rebuilds the closed field once, not once per option, when many options arrive", async () => {
    const select = mount<SwellSelect>(
      '<swell-select label="Country" value="C0"></swell-select>',
    );
    let rebuilt = 0;
    new MutationObserver((records) => (rebuilt += records.length)).observe(
      part(select, "start"),
      { childList: true },
    );
    select.insertAdjacentHTML(
      "beforeend",
      Array.from(
        { length: 300 },
        (_, index) =>
          `<swell-select-option value="C${index}"><img slot="start" src="${FLAG}" alt="">Country ${index}</swell-select-option>`,
      ).join(""),
    );
    expect(part(select, "text").textContent).toBe("Country 0");
    await new Promise((resolve) => setTimeout(resolve));
    expect(rebuilt).toBeLessThanOrEqual(3);
    expect(options(select)[299]?.getAttribute("aria-selected")).toBe("false");
  });

  it("follows a change inside the chosen option's start content", async () => {
    const select = mount<SwellSelect>(COUNTRY);
    await new Promise((resolve) => setTimeout(resolve));
    options(select)[0]?.querySelector("img")?.setAttribute("alt", "Flag");
    await new Promise((resolve) => setTimeout(resolve));
    expect(
      part(select, "start").querySelector("img")?.getAttribute("alt"),
    ).toBe("Flag");
  });

  it("focuses its field when its label is clicked", async () => {
    configure({ field: { label: { position: "above" } } });
    const select = mount<SwellSelect>(COUNTRY);
    await userEvent.click(part(select, "label"));
    expect(document.activeElement).toBe(select);
    expect(isOpen(select)).toBe(false);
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

  describe("keyboard", () => {
    const after = () => mount<HTMLInputElement>('<input aria-label="After">');
    const wait = (ms: number) =>
      new Promise((resolve) => setTimeout(resolve, ms));

    it("opens on Enter, Space, the arrows and Alt+ArrowDown, on the chosen option", async () => {
      const select = mount<SwellSelect>(COUNTRY);
      select.value = "CA";
      for (const key of [
        "{Enter}",
        " ",
        "{ArrowDown}",
        "{ArrowUp}",
        "{Alt>}{ArrowDown}{/Alt}",
      ]) {
        select.focus();
        await userEvent.keyboard(key);
        expect(isOpen(select), key).toBe(true);
        expect(document.activeElement, key).toBe(options(select)[1]);
        await userEvent.keyboard("{Escape}");
        expect(isOpen(select), key).toBe(false);
        expect(document.activeElement, key).toBe(select);
      }
    });

    it("opens on Home and End on the first and the last enabled option", async () => {
      const select = mount<SwellSelect>(COUNTRY);
      select.focus();
      await userEvent.keyboard("{End}");
      expect(document.activeElement).toBe(options(select)[1]);
      await userEvent.keyboard("{Escape}{Home}");
      expect(document.activeElement).toBe(options(select)[0]);
    });

    it("moves through the open list without wrapping, past disabled options", async () => {
      const select = mount<SwellSelect>(COUNTRY);
      const [united, canada] = options(select);
      select.focus();
      await userEvent.keyboard("{Enter}");
      const moves: [string, Element | undefined][] = [
        ["{ArrowDown}", canada],
        ["{ArrowDown}", canada],
        ["{ArrowUp}", united],
        ["{ArrowUp}", united],
      ];
      for (const [key, focused] of moves) {
        await userEvent.keyboard(key);
        expect(document.activeElement, key).toBe(focused);
      }
      expect(select.value).toBe("US");
    });

    it("chooses with Enter and Space, then focuses the field", async () => {
      const select = mount<SwellSelect>(COUNTRY);
      const events = record(select);
      select.focus();
      await userEvent.keyboard("{Enter}{ArrowDown}{Enter}");
      expect(select.value).toBe("CA");
      expect(isOpen(select)).toBe(false);
      expect(document.activeElement).toBe(select);
      await userEvent.keyboard(" {ArrowUp} ");
      expect(select.value).toBe("US");
      expect(document.activeElement).toBe(select);
      expect(events).toEqual(["input", "change", "input", "change"]);
    });

    it("jumps to the option whose label starts with the letters typed", async () => {
      const select = mount<SwellSelect>(`
        <swell-select label="Country">
          <swell-select-option>Cameroon</swell-select-option>
          <swell-select-option>Canada</swell-select-option>
          <swell-select-option>Chile</swell-select-option>
        </swell-select>`);
      const [cameroon, canada, chile] = options(select);
      select.focus();
      await userEvent.keyboard("can");
      expect(isOpen(select)).toBe(true);
      expect(document.activeElement).toBe(canada);
      await wait(600);
      await userEvent.keyboard("ch");
      expect(document.activeElement).toBe(chile);
      await wait(600);
      await userEvent.keyboard("c");
      expect(document.activeElement).toBe(cameroon);
      expect(select.value).toBe("");
    });

    it("takes a space into the search while the user types, as a native select does", async () => {
      const select = mount<SwellSelect>(`
        <swell-select label="Country">
          <swell-select-option>United Arab Emirates</swell-select-option>
          <swell-select-option>United Kingdom</swell-select-option>
          <swell-select-option>United States</swell-select-option>
        </swell-select>`);
      const [, kingdom, states] = options(select);
      select.focus();
      await userEvent.keyboard("United States");
      expect(document.activeElement).toBe(states);
      expect(isOpen(select)).toBe(true);
      expect(select.value).toBe("");
      await wait(600);
      // After a pause a space chooses again.
      await userEvent.keyboard("{ArrowUp} ");
      expect(select.value).toBe(kingdom?.value);
    });

    it("cycles through the options that start with a letter typed again", async () => {
      const select = mount<SwellSelect>(`
        <swell-select label="Country">
          <swell-select-option>Cameroon</swell-select-option>
          <swell-select-option>Canada</swell-select-option>
          <swell-select-option>Chile</swell-select-option>
        </swell-select>`);
      const [cameroon, canada, chile] = options(select);
      select.focus();
      for (const option of [cameroon, canada, chile]) {
        await userEvent.keyboard("c");
        expect(document.activeElement).toBe(option);
      }
    });

    it("moves ten options with PageDown and PageUp and chooses with Alt+ArrowUp", async () => {
      const select = mount<SwellSelect>(
        `<swell-select label="Country">${Array.from(
          { length: 25 },
          (_, index) =>
            `<swell-select-option>Country ${index}</swell-select-option>`,
        ).join("")}</swell-select>`,
      );
      const all = options(select);
      select.focus();
      await userEvent.keyboard("{Enter}");
      for (const [key, index] of [
        ["{PageDown}", 10],
        ["{PageDown}", 20],
        ["{PageDown}", 24],
        ["{PageUp}", 14],
      ] as const) {
        await userEvent.keyboard(key);
        expect(document.activeElement, key).toBe(all[index]);
      }
      await userEvent.keyboard("{Alt>}{ArrowUp}{/Alt}");
      expect(select.value).toBe("Country 14");
      expect(isOpen(select)).toBe(false);
      expect(document.activeElement).toBe(select);
    });

    it("closes on Escape and on a click outside without a change", async () => {
      const outside = mount<HTMLInputElement>('<input aria-label="Before">');
      const select = mount<SwellSelect>(COUNTRY);
      const events = record(select);
      await userEvent.click(combobox());
      await userEvent.keyboard("{ArrowDown}{Escape}");
      expect(isOpen(select)).toBe(false);
      await userEvent.click(combobox());
      expect(isOpen(select)).toBe(true);
      await userEvent.click(outside);
      expect(isOpen(select)).toBe(false);
      expect(select.value).toBe("US");
      expect(events).toEqual([]);
    });

    it("closes on Shift+Tab and moves back past its field", async () => {
      const before = mount<HTMLInputElement>('<input aria-label="Before">');
      const select = mount<SwellSelect>(COUNTRY);
      select.focus();
      await userEvent.keyboard("{Enter}{ArrowDown}");
      await userEvent.tab({ shift: true });
      expect(isOpen(select)).toBe(false);
      expect(document.activeElement).toBe(before);
    });

    it("closes on Tab without a change and moves on", async () => {
      const select = mount<SwellSelect>(COUNTRY);
      const next = after();
      select.focus();
      await userEvent.keyboard("{Enter}{ArrowDown}");
      await userEvent.tab();
      expect(isOpen(select)).toBe(false);
      expect(select.value).toBe("US");
      expect(document.activeElement).toBe(next);
    });

    it("is one Tab stop and skips its options", async () => {
      tabFromField();
      const select = mount<SwellSelect>(COUNTRY);
      const next = after();
      await userEvent.tab();
      expect(document.activeElement).toBe(select);
      await userEvent.tab();
      expect(document.activeElement).toBe(next);
    });
  });

  describe("list", () => {
    it("closes when it leaves the page while open, and opens again when it comes back", async () => {
      const select = mount<SwellSelect>(COUNTRY);
      await userEvent.click(combobox());
      const parent = select.parentElement as HTMLElement;
      select.remove();
      parent.append(select);
      expect(part(select, "field").getAttribute("aria-expanded")).toBe("false");
      expect(select.matches(":state(open)")).toBe(false);
      await userEvent.click(combobox());
      expect(isOpen(select)).toBe(true);
    });

    it("closes and lets the focus go when it is disabled while open", async () => {
      const select = mount<SwellSelect>(COUNTRY);
      await userEvent.click(combobox());
      select.disabled = true;
      expect(isOpen(select)).toBe(false);
      expect(options(select)).not.toContain(document.activeElement);
    });

    it("opens on a click after a press on its open field was released elsewhere", async () => {
      const outside = mount<HTMLInputElement>('<input aria-label="Before">');
      const select = mount<SwellSelect>(COUNTRY);
      await userEvent.click(combobox());
      await userEvent.dragAndDrop(part(select, "field"), outside);
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(isOpen(select)).toBe(false);
      part(select, "field").click();
      expect(isOpen(select)).toBe(true);
    });

    it("lines its list up with the field's right edge in a right-to-left select on a scrolling page", async () => {
      document.body.style.height = "3000px";
      try {
        const select = mount<SwellSelect>(
          COUNTRY.replace("<swell-select ", '<swell-select dir="rtl" '),
        );
        await userEvent.click(combobox());
        rest(select);
        const field = part(select, "field").getBoundingClientRect();
        const list = part(select, "list").getBoundingClientRect();
        expect(Math.abs(list.right - field.right)).toBeLessThan(1);
      } finally {
        document.body.style.height = "";
      }
    });

    it("closes on a click on its field while open", async () => {
      const select = mount<SwellSelect>(COUNTRY);
      await userEvent.click(combobox());
      expect(isOpen(select)).toBe(true);
      await userEvent.click(part(select, "field"));
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(isOpen(select)).toBe(false);
    });

    it("shows its list above a container that clips", async () => {
      const box = mount(
        `<div style="overflow: hidden; height: 60px">${COUNTRY}</div>`,
      );
      const select = box.querySelector("swell-select") as SwellSelect;
      await userEvent.click(combobox());
      expect(isOpen(select)).toBe(true);
      const list = part(select, "list").getBoundingClientRect();
      expect(list.bottom).toBeGreaterThan(box.getBoundingClientRect().bottom);
      expect(
        document
          .elementFromPoint(list.left + 20, list.bottom - 20)
          ?.closest("swell-select-option"),
      ).not.toBeNull();
    });

    it("opens below the field, or above it near the bottom of the window", async () => {
      const top = mount<SwellSelect>(COUNTRY);
      await userEvent.click(combobox());
      rest(top);
      const field = part(top, "field").getBoundingClientRect();
      const below = part(top, "list").getBoundingClientRect();
      expect(below.top).toBeGreaterThanOrEqual(field.bottom);
      expect(below.width).toBeGreaterThanOrEqual(field.width - 0.5);
      await userEvent.keyboard("{Escape}");
      document.body.replaceChildren();
      const low = mount(
        `<div style="position: fixed; bottom: 40px; left: 0; right: 0">${COUNTRY}</div>`,
      ).querySelector("swell-select") as SwellSelect;
      await userEvent.click(combobox());
      rest(low);
      const lowField = part(low, "field").getBoundingClientRect();
      const above = part(low, "list").getBoundingClientRect();
      expect(above.bottom).toBeLessThanOrEqual(lowField.top);
    });
  });

  describe("look", () => {
    const TRANSPARENT = "rgba(0, 0, 0, 0)";
    const field = (select: Element) => part(select, "field");
    const style = (select: Element, name: string) =>
      getComputedStyle(part(select, name));
    /** Finishes every transition inside the select, so its styles show their end values. */
    const settle = (select: Element) => {
      for (const node of select.shadowRoot?.querySelectorAll("*") ?? [])
        for (const animation of node.getAnimations()) animation.finish();
    };
    const floating = () =>
      configure({ field: { label: { position: "floating" } } });

    it("styles the label from the field label tokens", () => {
      configure({ field: { label: { position: "above" } } });
      const label = style(mount(COUNTRY), "label");
      expect([label.fontSize, label.fontWeight]).toEqual(["13px", "600"]);
      expect(label.color).toBe(
        probe("var(--swell-field-label-color-foreground)", "color"),
      );
    });

    it.each([
      ["xsmall", "12px", "12px", "16px"],
      ["medium", "14px", "13px", "18px"],
      ["xlarge", "18px", "17px", "22px"],
    ])(
      "takes its measures from the text of size %s: text and padding %s, label %s, chevron %s",
      (size, text, label, chevron) => {
        configure({ field: { label: { position: "above" } } });
        const select = mount(
          COUNTRY.replace("<swell-select ", `<swell-select size="${size}" `),
        );
        const box = style(select, "field");
        expect([box.fontSize, box.paddingInlineStart]).toEqual([text, text]);
        expect(style(select, "label").fontSize).toBe(label);
        expect(style(select, "chevron").width).toBe(chevron);
      },
    );

    it("raises its label to the size its text gives", () => {
      const select = mount<SwellSelect>(
        COUNTRY.replace("<swell-select ", '<swell-select size="small" '),
      );
      settle(select);
      expect(style(select, "label").fontSize).toBe("11px");
    });

    it("draws an outline field with four borders", () => {
      const box = getComputedStyle(field(mount(COUNTRY)));
      expect([
        box.borderTopWidth,
        box.borderLeftWidth,
        box.borderBottomWidth,
      ]).toEqual(["1px", "1px", "1px"]);
      expect(box.borderTopColor).toBe(
        probe("var(--swell-field-color-border)", "border-top-color"),
      );
      expect(box.backgroundColor).toBe(TRANSPARENT);
    });

    it("draws a filled field with a fill and a bottom border", () => {
      const box = getComputedStyle(
        field(
          mount(
            COUNTRY.replace(
              "<swell-select ",
              '<swell-select appearance="filled" ',
            ),
          ),
        ),
      );
      expect(box.backgroundColor).toBe(
        probe("var(--swell-field-color-background)"),
      );
      expect([box.borderTopWidth, box.borderBottomWidth]).toEqual([
        "0px",
        "1px",
      ]);
    });

    it("draws an underline field with a bottom border only", () => {
      const box = getComputedStyle(
        field(
          mount(
            COUNTRY.replace(
              "<swell-select ",
              '<swell-select appearance="underline" ',
            ),
          ),
        ),
      );
      expect(box.backgroundColor).toBe(TRANSPARENT);
      expect([box.borderTopWidth, box.borderBottomWidth]).toEqual([
        "0px",
        "1px",
      ]);
      expect(box.paddingLeft).toBe("0px");
    });

    it("takes the height of the control of its size", () => {
      for (const [size, height] of [
        ["xsmall", "32px"],
        ["small", "40px"],
        ["medium", "48px"],
        ["large", "56px"],
        ["xlarge", "64px"],
      ]) {
        document.body.replaceChildren();
        const select = mount(
          COUNTRY.replace("<swell-select ", `<swell-select size="${size}" `),
        );
        expect(getComputedStyle(field(select)).height, size).toBe(height);
      }
    });

    it("draws the border in the focus color with a ring while focused or open", async () => {
      const select = mount<SwellSelect>(COUNTRY);
      const focus = probe("var(--swell-focus-color)", "border-top-color");
      select.focus();
      settle(select);
      const box = getComputedStyle(field(select));
      expect(box.borderTopColor).toBe(focus);
      expect(box.boxShadow).not.toBe("none");
      expect(box.outlineStyle).toBe("none");
      await userEvent.click(combobox());
      settle(select);
      expect(document.activeElement).not.toBe(select);
      expect(getComputedStyle(field(select)).borderTopColor).toBe(focus);
    });

    for (const appearance of ["outline", "filled", "underline"])
      it(`keeps the danger look on a focused or open invalid ${appearance} field and thickens its line`, async () => {
        const select = mount<SwellSelect>(
          COUNTRY.replace(
            "<swell-select ",
            `<swell-select appearance="${appearance}" invalid `,
          ),
        );
        settle(select);
        const blurred = getComputedStyle(field(select)).boxShadow;
        const danger = probe("var(--swell-color-danger)", "border-top-color");
        const expectDanger = () => {
          settle(select);
          const box = getComputedStyle(field(select));
          expect(box.borderBottomColor).toBe(danger);
          expect(box.boxShadow).toContain(danger);
          expect(box.boxShadow).not.toBe(blurred);
          if (appearance === "outline")
            expect(box.boxShadow).toContain(
              probe("var(--swell-field-invalid-color-ring)"),
            );
        };
        select.focus();
        expectDanger();
        await userEvent.click(combobox());
        expectDanger();
      });

    it("rings an invalid field and puts an icon in its error", () => {
      const select = mount(
        COUNTRY.replace(
          'label="Country"',
          'label="Country" error="Choose a country" invalid',
        ),
      );
      settle(select);
      const box = getComputedStyle(field(select));
      expect(box.borderTopColor).toBe(
        probe("var(--swell-color-danger)", "border-top-color"),
      );
      expect(box.boxShadow).not.toBe("none");
      const error = part(select, "swell-select-error");
      expect(error.querySelector("svg")).toBeNull();
      expect(error.textContent).toBe("Choose a country");
    });

    it("fades a disabled field", () => {
      const select = mount(
        COUNTRY.replace("<swell-select ", "<swell-select disabled "),
      );
      expect(getComputedStyle(field(select)).opacity).toBe("0.5");
    });

    it("puts its label above at size xsmall, where a floating label has no room", () => {
      configure({ field: { label: { position: "floating" } } });
      const select = mount(
        COUNTRY.replace("<swell-select", '<swell-select size="xsmall"'),
      );
      expect(select.matches(":state(above)")).toBe(true);
      expect(getComputedStyle(part(select, "field")).height).toBe("32px");
    });

    it("draws the hint and the error from the base font and the quiet color", () => {
      configure({
        font: { family: "Georgia", weight: 300, tracking: 0.05, leading: 2 },
        color: { secondary: { foreground: "#008000" } },
      });
      const select = mount(
        COUNTRY.replace(
          'label="Country"',
          'label="Country" hint="Where we ship" error="Required" invalid',
        ),
      );
      const hint = style(select, "swell-select-hint");
      expect(hint.fontFamily).toContain("Georgia");
      expect(hint.fontWeight).toBe("300");
      expect(hint.letterSpacing).toBe("0.65px");
      expect(hint.lineHeight).toBe("26px");
      expect(hint.color).toBe("rgb(0, 128, 0)");
      expect(style(select, "swell-select-error").fontWeight).toBe("600");
    });

    it("starts the placeholder and the chosen text where the field's padding ends", () => {
      const select = mount<SwellSelect>(COUNTRY.replace(' value="US"', ""));
      const start = () =>
        part(
          select,
          select.value ? "text" : "placeholder",
        ).getBoundingClientRect().left -
        field(select).getBoundingClientRect().left;
      expect(start()).toBe(15);
      select.value = "CA";
      expect(start()).toBe(15);
    });

    it("keeps the chevron in the middle of the field with a floating label", () => {
      floating();
      for (const value of ["", ' value="US"']) {
        document.body.replaceChildren();
        const select = mount(COUNTRY.replace(' value="US"', value));
        const middle = (element: Element) => {
          const rect = element.getBoundingClientRect();
          return (rect.top + rect.bottom) / 2;
        };
        expect(
          Math.abs(middle(part(select, "chevron")) - middle(field(select))),
          value,
        ).toBeLessThan(1.5);
      }
    });

    it("shows the placeholder in the quiet color", () => {
      configure({ field: { label: { position: "above" } } });
      const select = mount(COUNTRY.replace(' value="US"', ""));
      expect(style(select, "placeholder").color).toBe(
        probe("var(--swell-color-secondary-foreground)", "color"),
      );
    });

    it("floats its label in an empty field and raises it for a value or an open list", async () => {
      floating();
      const select = mount<SwellSelect>(COUNTRY.replace(' value="US"', ""));
      const center = (element: Element) => {
        const rect = element.getBoundingClientRect();
        return (rect.top + rect.bottom) / 2;
      };
      settle(select);
      expect(
        Math.abs(center(part(select, "label")) - center(field(select))),
      ).toBeLessThan(2);
      expect(style(select, "placeholder").opacity).toBe("0");
      await userEvent.click(combobox());
      settle(select);
      expect(center(part(select, "label"))).toBeLessThan(
        center(field(select)) - 4,
      );
      await userEvent.keyboard("{Enter}");
      settle(select);
      expect(
        part(select, "label").getBoundingClientRect().bottom,
      ).toBeLessThanOrEqual(
        part(select, "text").getBoundingClientRect().top + 1,
      );
    });

    it("raises its label to 12px, weight 500, 6px from the top", () => {
      const select = mount<SwellSelect>(COUNTRY);
      settle(select);
      const label = style(select, "label");
      expect([label.fontSize, label.fontWeight, label.lineHeight]).toEqual([
        "12px",
        "500",
        "16px",
      ]);
      expect(label.color).toBe(
        probe("var(--swell-color-secondary-foreground)", "color"),
      );
      const top =
        part(select, "label").getBoundingClientRect().top -
        field(select).getBoundingClientRect().top;
      expect(Math.abs(top - 6)).toBeLessThanOrEqual(0.5);
    });

    it("keeps its raised label 2px inside a field whose height leaves little room for its text", () => {
      configure({ font: { size: "15px" }, control: { height: "40px" } });
      const select = mount<SwellSelect>(COUNTRY);
      settle(select);
      expect(
        part(select, "label").getBoundingClientRect().top -
          field(select).getBoundingClientRect().top,
      ).toBeGreaterThanOrEqual(1.9);
    });

    it.each([
      ["xsmall", 12],
      ["xlarge", 18],
    ])(
      "gives its options and the gap of its value the text of size %s",
      (size, text) => {
        const select = mount(
          COUNTRY.replace("<swell-select ", `<swell-select size="${size}" `),
        );
        const style = getComputedStyle(options(select)[1] as Element);
        expect([style.fontSize, style.paddingTop, style.paddingLeft]).toEqual([
          `${text}px`,
          `${text - 2}px`,
          `${text + 2}px`,
        ]);
        expect(getComputedStyle(part(select, "value")).columnGap).toBe(
          `${text - 6}px`,
        );
      },
    );

    it("rings an invalid field at 9%, shakes it and slides its error in", () => {
      const select = mount(
        COUNTRY.replace(
          "<swell-select ",
          '<swell-select error="Choose a country" invalid ',
        ),
      );
      const [shake] = field(select).getAnimations();
      const frames =
        (shake?.effect as KeyframeEffect | null)?.getKeyframes() ?? [];
      expect(
        frames.find((frame) => Math.abs((frame.offset ?? -1) - 0.3) < 0.001)
          ?.transform,
      ).toBe("translateX(-5px)");
      const [entrance] = part(select, "swell-select-error").getAnimations();
      const [from] =
        (entrance?.effect as KeyframeEffect | null)?.getKeyframes() ?? [];
      expect(from?.transform).toBe("translateY(-6px)");
      settle(select);
      expect(getComputedStyle(field(select)).boxShadow).toContain(
        probe("var(--swell-field-invalid-color-ring)"),
      );
    });

    it("draws an 18px chevron", () => {
      const chevron = style(mount(COUNTRY), "chevron");
      expect([chevron.width, chevron.height]).toEqual(["18px", "18px"]);
    });

    it("places its list 12px under the field", async () => {
      const select = mount<SwellSelect>(COUNTRY);
      await userEvent.click(combobox());
      settle(select);
      const gap =
        part(select, "list").getBoundingClientRect().top -
        field(select).getBoundingClientRect().bottom;
      expect(Math.abs(gap - 12)).toBeLessThanOrEqual(0.5);
    });

    it("lines its list up with the field's end edge when it would leave the window", async () => {
      const select = mount(
        `<div style="display: flex; justify-content: flex-end"><div style="width: 120px">${COUNTRY}</div></div>`,
      ).querySelector("swell-select") as SwellSelect;
      part(select, "list").style.width = "300px";
      await userEvent.click(combobox());
      settle(select);
      expect(part(select, "list").getBoundingClientRect().right).toBe(
        field(select).getBoundingClientRect().right,
      );
    });

    it("pops its list in from .96 of its size, from the field's side, on every open", async () => {
      /** The scale and the vertical shift the list's running entrance starts from. */
      const start = (select: Element) => {
        const list = part(select, "list");
        const entrance = list
          .getAnimations()
          .find((animation) =>
            (
              (animation.effect as KeyframeEffect | null)?.getKeyframes() ?? []
            ).some((frame) => frame.transform),
          );
        const [from] =
          (entrance?.effect as KeyframeEffect | null)?.getKeyframes() ?? [];
        const matrix = new DOMMatrix(String(from?.transform));
        return { scale: matrix.a, shift: matrix.f };
      };
      const origin = (select: Element) =>
        parseFloat(
          getComputedStyle(part(select, "list")).transformOrigin.split(
            " ",
          )[1] ?? "",
        );
      const high = mount<SwellSelect>(COUNTRY);
      await userEvent.click(combobox());
      expect(start(high).scale).toBeCloseTo(0.96, 3);
      expect(start(high).shift).toBeLessThan(0);
      settle(high);
      expect(origin(high)).toBe(0);
      await userEvent.keyboard("{Escape}");
      document.body.replaceChildren();
      const low = mount(
        `<div style="position: fixed; bottom: 40px; left: 0; right: 0">${COUNTRY}</div>`,
      ).querySelector("swell-select") as SwellSelect;
      for (let open = 0; open < 2; open++) {
        await userEvent.click(combobox());
        expect(start(low).shift).toBeGreaterThan(0);
        settle(low);
        expect(origin(low)).toBeCloseTo(
          part(low, "list").getBoundingClientRect().height,
          0,
        );
        await userEvent.keyboard("{Escape}");
      }
    });

    it("turns the chevron over while open", async () => {
      const select = mount<SwellSelect>(COUNTRY);
      expect(style(select, "chevron").transform).toBe("none");
      configure({
        motion: { duration: { base: "0ms", fast: "0ms", slow: "0ms" } },
      });
      await userEvent.click(combobox());
      expect(style(select, "chevron").transform).not.toBe("none");
    });

    it("keeps a scrolled list from scrolling the page", async () => {
      const select = mount<SwellSelect>(COUNTRY);
      await userEvent.click(combobox());
      expect(style(select, "list").overscrollBehaviorY).toBe("contain");
    });

    it("draws the chosen option's svg in the field at 18px in the quiet color", () => {
      const select = mount<SwellSelect>(
        `<swell-select label="Country" value="CA"><swell-select-option value="CA"><svg slot="start" viewBox="0 0 24 24"></svg>Canada</swell-select-option></swell-select>`,
      );
      const icon = select.shadowRoot?.querySelector(".start svg") as SVGElement;
      const box = icon.getBoundingClientRect();
      expect([box.width, box.height]).toEqual([18, 18]);
      expect(getComputedStyle(icon).color).toBe(
        probe("var(--swell-color-secondary-foreground)", "color"),
      );
    });

    it("draws its list from the overlay tokens", async () => {
      configure({
        overlay: {
          color: { background: "#fafafa", border: "#00ff00" },
          border: { radius: "4px" },
        },
      });
      const select = mount<SwellSelect>(COUNTRY);
      await userEvent.click(combobox());
      settle(select);
      const list = style(select, "list");
      expect(list.backgroundColor).toBe("rgb(250, 250, 250)");
      expect(list.borderTopColor).toBe("rgb(0, 255, 0)");
      expect(list.borderTopWidth).toBe("1px");
      expect(list.borderTopLeftRadius).toBe("4px");
      expect(parseFloat(list.maxHeight)).toBeLessThanOrEqual(320);
    });
  });

  it("fills an outline field with field.outline.color.background", () => {
    configure({ field: { outline: { color: { background: "#1b1916" } } } });
    const el = mount(
      '<swell-select label="Country"><swell-select-option value="us">United States</swell-select-option></swell-select>',
    );
    const field = el.shadowRoot?.querySelector(".field") as Element;
    expect(getComputedStyle(field).backgroundColor).toBe("rgb(27, 25, 22)");
  });

  describe("hidden options", () => {
    const HIDDEN = `
      <swell-select label="Country" value="CA">
        <swell-select-option value="US" hidden>United States</swell-select-option>
        <swell-select-option value="CA">Canada</swell-select-option>
        <swell-select-option value="FR" hidden>France</swell-select-option>
        <swell-select-option value="MX">Mexico</swell-select-option>
      </swell-select>`;

    it("leaves hidden options out of the list, the keys and the divider", async () => {
      const select = mount<SwellSelect>(HIDDEN);
      const [us, ca, fr, mx] = options(select);
      select.focus();
      await userEvent.keyboard("{ArrowDown}");
      expect(document.activeElement).toBe(ca);
      await userEvent.keyboard("{ArrowDown}");
      expect(document.activeElement).toBe(mx);
      await userEvent.keyboard("{Home}");
      expect(document.activeElement).toBe(ca);
      expect(us?.checkVisibility()).toBe(false);
      expect(fr?.checkVisibility()).toBe(false);
      expect(getComputedStyle(ca as Element).borderTopStyle).toBe("none");
      expect(getComputedStyle(mx as Element).borderTopStyle).toBe("solid");
    });

    it("moves the divider to the next option on show as the first one hides and shows", () => {
      const select = mount<SwellSelect>(HIDDEN);
      const [us, ca, , mx] = options(select);
      (us as HTMLElement).hidden = false;
      expect(getComputedStyle(us as Element).borderTopStyle).toBe("none");
      expect(getComputedStyle(ca as Element).borderTopStyle).toBe("solid");
      (us as HTMLElement).hidden = true;
      expect(getComputedStyle(ca as Element).borderTopStyle).toBe("none");
      (ca as HTMLElement).hidden = true;
      expect(getComputedStyle(mx as Element).borderTopStyle).toBe("none");
    });

    it("moves the divider when a first option that isn't chosen hides", () => {
      const select = mount<SwellSelect>(
        '<swell-select label="Country"><swell-select-option value="US">United States</swell-select-option><swell-select-option value="CA">Canada</swell-select-option></swell-select>',
      );
      const [us, ca] = options(select);
      (us as HTMLElement).hidden = true;
      expect(getComputedStyle(ca as Element).borderTopStyle).toBe("none");
    });

    it("counts only the options of its list as the first one", () => {
      const select = mount<SwellSelect>(
        '<swell-select label="Country"><swell-select-option value="X" slot="other">Other</swell-select-option><swell-select-option value="US">United States</swell-select-option><swell-select-option value="CA">Canada</swell-select-option><swell-select-option value="MX">Mexico</swell-select-option></swell-select>',
      );
      const [, us, , mx] = options(select);
      (mx as HTMLElement).toggleAttribute("disabled", true);
      expect(getComputedStyle(us as Element).borderTopStyle).toBe("none");
    });

    it("unmarks a chosen option that hides and clears the field", () => {
      const select = mount<SwellSelect>(HIDDEN);
      const [, ca] = options(select);
      (ca as HTMLElement).hidden = true;
      expect(ca?.getAttribute("aria-selected")).toBe("false");
      expect(ca?.matches(":state(selected)")).toBe(false);
      expect(part(select, "value").hidden).toBe(true);
    });

    it("updates the options in one pass as many arrive, not one pass per option", async () => {
      const select = mount<SwellSelect>(
        '<swell-select label="Country"></swell-select>',
      );
      let writes = 0;
      const observer = new MutationObserver((records) => {
        writes += records.length;
      });
      observer.observe(select, {
        attributeFilter: ["aria-selected"],
        subtree: true,
      });
      select.insertAdjacentHTML(
        "beforeend",
        Array.from(
          { length: 300 },
          (_, i) =>
            `<swell-select-option value="${i}">${i}</swell-select-option>`,
        ).join(""),
      );
      await new Promise((resolve) => setTimeout(resolve));
      observer.disconnect();
      // A few writes per option; a pass per option would make tens of thousands.
      expect(writes).toBeLessThan(300 * 6);
    });

    it("takes no value of a hidden option", () => {
      const select = mount<SwellSelect>(HIDDEN);
      select.value = "US";
      expect(part(select, "value").hidden).toBe(true);
    });
  });

  describe("autofill", () => {
    const AUTOFILL = COUNTRY.replace(
      'name="country" value="US"',
      'name="country" autocomplete="country"',
    );
    const native = (select: Element) =>
      select.shadowRoot?.querySelector("select") as HTMLSelectElement;
    const tick = () => new Promise((resolve) => setTimeout(resolve));
    /** What browser autofill does to a select: it sets the value and fires input, then change. */
    const autofill = (select: Element, value: string) => {
      const target = native(select);
      target.value = value;
      target.dispatchEvent(
        new Event("input", { bubbles: true, composed: true }),
      );
      target.dispatchEvent(new Event("change", { bubbles: true }));
    };

    it("keeps a hidden native select with its enabled options and its autocomplete, for the browser to fill", async () => {
      const select = mount<SwellSelect>(AUTOFILL);
      await tick();
      const target = native(select);
      expect(target.hidden).toBe(true);
      expect(target.getAttribute("autocomplete")).toBe("country");
      expect(
        [...target.options].map((option) => [option.value, option.text]),
      ).toEqual([
        ["", ""],
        ["US", "United States"],
        ["CA", "Canada"],
      ]);
      expect(target.value).toBe("");
    });

    it("leaves the native select empty without autocomplete or with autocomplete off", async () => {
      for (const html of [
        COUNTRY,
        AUTOFILL.replace('autocomplete="country"', 'autocomplete="OFF"'),
      ]) {
        const select = mount<SwellSelect>(html);
        await tick();
        expect(native(select).options).toHaveLength(0);
        expect(native(select).hasAttribute("autocomplete")).toBe(false);
      }
    });

    it("follows a change of a single option", async () => {
      const select = mount<SwellSelect>(AUTOFILL);
      await tick();
      const [us, ca, mx] = options(select);
      (us as SwellSelectOption).hidden = true;
      ((ca as SwellSelectOption).firstChild as Text).data = "Kanada";
      (mx as SwellSelectOption).disabled = false;
      await tick();
      const mirrored = () =>
        [...native(select).options].map((option) => [
          option.value,
          option.text,
        ]);
      expect(mirrored()).toEqual([
        ["", ""],
        ["CA", "Kanada"],
        ["MX", "Mexico"],
      ]);
      (ca as SwellSelectOption).value = "CAN";
      await tick();
      expect(mirrored()[1]).toEqual(["CAN", "Kanada"]);
    });

    it("copies many options that arrive at once in one pass", async () => {
      const select = mount<SwellSelect>(
        '<swell-select label="Country" autocomplete="country"></swell-select>',
      );
      await tick();
      let rebuilt = 0;
      new MutationObserver((records) => (rebuilt += records.length)).observe(
        native(select),
        { childList: true },
      );
      select.insertAdjacentHTML(
        "beforeend",
        Array.from(
          { length: 300 },
          (_, i) =>
            `<swell-select-option value="${i}">${i}</swell-select-option>`,
        ).join(""),
      );
      await tick();
      expect(native(select).options).toHaveLength(301);
      expect(rebuilt).toBeLessThanOrEqual(2);
    });

    it("takes no choice when autofill empties it, also with an option whose value is empty", async () => {
      const select = mount<SwellSelect>(
        AUTOFILL.replace(
          "<swell-select-option",
          '<swell-select-option value="">Any</swell-select-option><swell-select-option',
        ),
      );
      await tick();
      const events = record(select);
      autofill(select, "");
      expect(events).toEqual([]);
      expect(part(select, "value").hidden).toBe(true);
    });

    it("follows its options, its choice and its autocomplete", async () => {
      const select = mount<SwellSelect>(AUTOFILL);
      select.insertAdjacentHTML(
        "beforeend",
        '<swell-select-option value="DE">Germany</swell-select-option>',
      );
      select.value = "CA";
      await tick();
      expect([...native(select).options].map((option) => option.value)).toEqual(
        ["", "US", "CA", "DE"],
      );
      expect(native(select).value).toBe("CA");
      select.removeAttribute("autocomplete");
      await tick();
      expect(native(select).options).toHaveLength(0);
    });

    it("takes the value autofill puts in as the user's choice, with one input and one change, without opening or taking the focus", async () => {
      const outside = mount<HTMLInputElement>('<input aria-label="Name">');
      const select = mount<SwellSelect>(AUTOFILL);
      await tick();
      outside.focus();
      const events = record(select);
      autofill(select, "CA");
      expect(select.value).toBe("CA");
      expect(part(select, "text").textContent).toBe("Canada");
      expect(events).toEqual(["input", "change"]);
      expect(isOpen(select)).toBe(false);
      expect(document.activeElement).toBe(outside);
      autofill(select, "MX");
      autofill(select, "CA");
      expect(select.value).toBe("CA");
      expect(events).toEqual(["input", "change"]);
    });

    it("ignores autofill while disabled", async () => {
      const select = mount<SwellSelect>(
        AUTOFILL.replace("<swell-select ", "<swell-select disabled "),
      );
      await tick();
      expect(native(select).disabled).toBe(true);
      autofill(select, "CA");
      expect(select.value).toBe("");
    });
  });

  it("sets its list and options in the base line height", () => {
    configure({ font: { leading: 2 } });
    const select = mount<SwellSelect>(COUNTRY);
    const [us] = options(select);
    expect(getComputedStyle(part(select, "list")).lineHeight).toBe("28px");
    const start = us?.shadowRoot?.querySelector(".start") as Element;
    const check = us?.shadowRoot?.querySelector(".check") as Element;
    expect(getComputedStyle(start).height).toBe("28px");
    expect(getComputedStyle(check).height).toBe("28px");
  });

  it("shows its placeholder when it has no label to rest on it", () => {
    const select = mount<SwellSelect>(
      '<swell-select aria-label="Country" placeholder="Select a country"><swell-select-option value="US">United States</swell-select-option></swell-select>',
    );
    expect(select.matches(":state(floating)")).toBe(true);
    expect(getComputedStyle(part(select, "placeholder")).opacity).toBe("1");
  });

  it("cuts its value and its label in a narrow place, and keeps the first letters", () => {
    const select = (label: string) =>
      `<swell-select label="${label}" value="a"><swell-select-option value="a">Standard shipping and handling</swell-select-option></swell-select>`;
    const place = mount(
      `<div style="display: grid; grid-template-columns: min-content; width: 60px">${select("Shipping method")}</div>`,
    );
    const el = place.firstElementChild as Element;
    expect(el.getBoundingClientRect().width).toBe(84);
    const label = part(el, "label");
    expect(label.getClientRects()).toHaveLength(1);
    expect(label.offsetWidth).toBeLessThan(60);
    expect(label.offsetHeight).toBe(
      parseFloat(getComputedStyle(label).lineHeight),
    );
    const wide = mount(`<div style="width: 160px">${select("A")}</div>`);
    expect(wide.scrollWidth).toBe(160);
  });

  describe("forced colors", () => {
    it.skipIf(!emulatesForcedColors)(
      "draws the option under the focus in the highlight colors, its hint too, without a backplate",
      () =>
        inForcedColors(async () => {
          const select = mount<SwellSelect>(COUNTRY);
          select.value = "CA";
          select.focus();
          await userEvent.keyboard("{Enter}");
          const option = options(select)[1] as Element;
          for (const animation of option.getAnimations()) animation.finish();
          const style = getComputedStyle(option);
          expect(style.forcedColorAdjust).toBe("none");
          expect(style.color).toBe(probe("HighlightText", "color"));
          expect(style.backgroundColor).toBe(probe("Highlight"));
          expect(getComputedStyle(part(option, "hint")).color).toBe(
            probe("HighlightText", "color"),
          );
          expect(style.outlineColor).toBe(probe("HighlightText", "color"));
          expect(style.transitionDuration).toBe("0s");
        }),
    );
  });
});
