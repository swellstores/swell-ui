import { afterEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import { mount, probe } from "../../../testing/probe.ts";
import "../button/button.ts";
import "./status.ts";

const DANGER = "rgb(215, 55, 61)";
const TRANSPARENT = "rgba(0, 0, 0, 0)";

const message = (el: Element) =>
  el.shadowRoot?.querySelector('[part="message"]') as HTMLElement;
const icon = (el: Element) =>
  el.shadowRoot?.querySelector(".icon") as HTMLElement;

afterEach(() => {
  document.body.replaceChildren();
  configure({});
});

describe("swell-status", () => {
  it("announces a danger message as an alert", async () => {
    mount('<swell-status type="danger">Card declined</swell-status>');
    await expect.element(page.getByRole("alert")).toBeInTheDocument();
    await expect.element(page.getByRole("status")).not.toBeInTheDocument();
  });

  it.each(['type="success"', 'type="warning"', ""])(
    "announces %s as a status",
    async (type) => {
      mount(`<swell-status ${type}>Saved</swell-status>`);
      await expect.element(page.getByRole("status")).toBeInTheDocument();
      await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
    },
  );

  it("updates the role and the icon when the type changes", () => {
    const el = mount('<swell-status type="success">Saved</swell-status>');
    const success = icon(el).innerHTML;
    el.setAttribute("type", "danger");
    expect(message(el).getAttribute("role")).toBe("alert");
    expect(icon(el).innerHTML).not.toBe(success);
  });

  it("draws a filled danger message", () => {
    const el = mount(
      '<swell-status type="danger">Card declined</swell-status>',
    );
    expect(getComputedStyle(message(el)).borderTopColor).toBe(DANGER);
    expect(getComputedStyle(message(el)).backgroundColor).toBe(
      probe("var(--swell-color-secondary-background)"),
    );
    expect(getComputedStyle(icon(el)).color).toBe(DANGER);
  });

  it("drops the background in outline and the border and padding in plain", () => {
    const outline = mount(
      '<swell-status type="danger" appearance="outline">A</swell-status>',
    );
    expect(getComputedStyle(message(outline)).backgroundColor).toBe(
      TRANSPARENT,
    );
    const plain = mount(
      '<swell-status type="danger" appearance="plain">B</swell-status>',
    );
    expect(getComputedStyle(message(plain)).borderTopWidth).toBe("0px");
    expect(getComputedStyle(message(plain)).paddingTop).toBe("0px");
  });

  it.each(["", 'type="nope"'])(
    "shows no icon and a plain border with %s",
    (type) => {
      const el = mount(`<swell-status ${type}>Note</swell-status>`);
      expect(icon(el).hidden).toBe(true);
      expect(getComputedStyle(message(el)).borderTopColor).toBe(
        probe("var(--swell-color-border)", "border-top-color"),
      );
    },
  );

  it("follows the configured appearance", () => {
    const el = mount('<swell-status type="success">Saved</swell-status>');
    configure({ components: { status: { appearance: "outline" } } });
    expect(el.matches(":state(outline)")).toBe(true);
  });

  it("isn't focusable, and Tab reaches the controls inside it", async () => {
    const el = mount(
      '<swell-status type="danger">Declined <swell-button>Retry</swell-button></swell-status>',
    );
    expect(el.tabIndex).toBe(-1);
    await userEvent.tab();
    expect(document.activeElement).toBe(el.querySelector("swell-button"));
  });
});
