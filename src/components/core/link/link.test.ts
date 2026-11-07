import { afterEach, describe, expect, it } from "vitest";
import { page, server, userEvent } from "vitest/browser";
import { mount, tabFromField } from "../../../testing/probe.ts";
import "./link.ts";

const ACCENT = "rgb(58, 102, 245)";
const FOREGROUND = "rgb(14, 17, 23)";
// WebKit's Tab skips links by default, as Safari does.
const tabReachesLinks = server.browser !== "webkit";

const anchor = (el: Element) =>
  el.shadowRoot?.querySelector("a") as HTMLAnchorElement;

afterEach(() => {
  document.body.replaceChildren();
  history.replaceState(null, "", location.pathname + location.search);
});

describe("swell-link", () => {
  it("is a link named by its content, with its href", async () => {
    mount('<swell-link href="/cart">Edit</swell-link>');
    await expect
      .element(page.getByRole("link", { name: "Edit" }))
      .toHaveAttribute("href", "/cart");
  });

  it.skipIf(!tabReachesLinks)("takes focus with Tab", async () => {
    tabFromField();
    const el = mount('<swell-link href="/cart">Edit</swell-link>');
    await userEvent.tab();
    expect(el.shadowRoot?.activeElement).toBe(anchor(el));
  });

  it("follows its href on Enter", async () => {
    const el = mount('<swell-link href="#edited">Edit</swell-link>');
    el.focus();
    expect(el.shadowRoot?.activeElement).toBe(anchor(el));
    await userEvent.keyboard("{Enter}");
    expect(location.hash).toBe("#edited");
  });

  it("passes target and rel to its anchor", () => {
    const el = mount(
      '<swell-link href="/terms" target="_blank" rel="noopener">Terms</swell-link>',
    );
    expect([anchor(el).target, anchor(el).rel]).toEqual(["_blank", "noopener"]);
  });

  it("draws a primary link in the accent and a secondary one in the text color", () => {
    expect(
      getComputedStyle(anchor(mount('<swell-link href="/a">A</swell-link>')))
        .color,
    ).toBe(ACCENT);
    const secondary = getComputedStyle(
      anchor(mount('<swell-link href="/b" variant="secondary">B</swell-link>')),
    );
    expect(secondary.color).toBe(FOREGROUND);
    expect(secondary.textDecorationLine).toBe("underline");
  });

  it.skipIf(!tabReachesLinks)(
    "shows the focus outline from the focus tokens",
    async () => {
      tabFromField();
      const el = mount('<swell-link href="/a">A</swell-link>');
      await userEvent.tab();
      expect(getComputedStyle(anchor(el)).outlineWidth).toBe("2px");
      expect(getComputedStyle(anchor(el)).outlineColor).toBe(ACCENT);
    },
  );

  it("isn't a link and takes no focus without an href", async () => {
    const el = mount("<swell-link>Soon</swell-link>");
    await expect.element(page.getByRole("link")).not.toBeInTheDocument();
    el.focus();
    expect(document.activeElement).not.toBe(el);
  });
});
