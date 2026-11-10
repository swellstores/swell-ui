import { afterEach, describe, expect, it, vi } from "vitest";
import { page, server, userEvent } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import { mount, probe, tabFromField } from "../../../testing/probe.ts";
import "./link.ts";

const ACCENT = "rgb(58, 102, 245)";
// WebKit's Tab skips links by default, as Safari does.
const tabReachesLinks = server.browser !== "webkit";

const anchor = (el: Element) =>
  el.shadowRoot?.querySelector("a") as HTMLAnchorElement;

afterEach(() => {
  configure({});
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

  it("leaves Space on its anchor to the anchor", async () => {
    const el = mount('<swell-link href="#edited">Edit</swell-link>');
    let clicks = 0;
    el.addEventListener("click", () => clicks++);
    let prevented = true;
    const read = (event: KeyboardEvent) => (prevented = event.defaultPrevented);
    document.addEventListener("keydown", read);
    el.focus();
    await userEvent.keyboard(" ");
    document.removeEventListener("keydown", read);
    expect(clicks).toBe(0);
    expect(prevented).toBe(false);
  });

  it("names its anchor with its own aria-label, as a link of an icon alone needs", async () => {
    const el = mount(
      '<swell-link href="/cart" aria-label="Cart"><svg slot="start" viewBox="0 0 24 24" aria-hidden="true"></svg></swell-link>',
    );
    await expect
      .element(page.getByRole("link", { name: "Cart" }))
      .toHaveAttribute("href", "/cart");
    el.setAttribute("aria-label", "Bag");
    expect(anchor(el).getAttribute("aria-label")).toBe("Bag");
    el.removeAttribute("aria-label");
    expect(anchor(el).hasAttribute("aria-label")).toBe(false);
  });

  it("keeps its aria-label as an href comes and goes: the anchor's name, then the button's", async () => {
    const el = mount(
      '<swell-link aria-label="Menu"><svg slot="start" viewBox="0 0 24 24" aria-hidden="true"></svg></swell-link>',
    );
    el.setAttribute("href", "/menu");
    await expect
      .element(page.getByRole("link", { name: "Menu" }))
      .toBeInTheDocument();
    el.removeAttribute("href");
    await expect.element(page.getByRole("button", { name: "Menu" })).toBe(el);
  });

  it("passes target and rel to its anchor", () => {
    const el = mount(
      '<swell-link href="/terms" target="_blank" rel="noopener">Terms</swell-link>',
    );
    expect([anchor(el).target, anchor(el).rel]).toEqual(["_blank", "noopener"]);
  });

  it("draws a primary link in the accent and a secondary one in the quiet text color", () => {
    expect(
      getComputedStyle(anchor(mount('<swell-link href="/a">A</swell-link>')))
        .color,
    ).toBe(ACCENT);
    const secondary = getComputedStyle(
      anchor(mount('<swell-link href="/b" variant="secondary">B</swell-link>')),
    );
    expect(secondary.color).toBe(
      probe("var(--swell-color-secondary-foreground)", "color"),
    );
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

  describe("without an href", () => {
    const link = (el: Element) =>
      el.shadowRoot?.querySelector('[part="link"]') as HTMLElement;

    it("is the button itself, named by its content", async () => {
      const el = mount("<swell-link>Sign in</swell-link>");
      await expect
        .element(page.getByRole("button", { name: "Sign in" }))
        .toBe(el);
      await expect.element(page.getByRole("link")).not.toBeInTheDocument();
      expect(el.shadowRoot?.querySelector("button, a")).toBeNull();
      expect(link(el).localName).toBe("span");
    });

    it("takes its name and state from its own aria attributes", async () => {
      const el = mount(
        '<swell-link aria-label="Change the language" aria-expanded="false" aria-controls="languages">EN</swell-link><div id="languages"></div>',
      );
      await expect
        .element(
          page.getByRole("button", {
            name: "Change the language",
            expanded: false,
          }),
        )
        .toBe(el);
    });

    it("takes focus with Tab", async () => {
      tabFromField();
      const el = mount("<swell-link>Sign in</swell-link>");
      await userEvent.tab();
      expect(document.activeElement).toBe(el);
      expect(el.shadowRoot?.activeElement).toBeNull();
    });

    it("fires one click on Enter and one on Space, and cancels the keys' own actions", async () => {
      const el = mount("<swell-link>Sign in</swell-link>");
      let clicks = 0;
      el.addEventListener("click", () => clicks++);
      const prevented: boolean[] = [];
      const read = (event: KeyboardEvent) =>
        prevented.push(event.defaultPrevented);
      document.addEventListener("keydown", read);
      el.focus();
      await userEvent.keyboard("{Enter}");
      expect(clicks).toBe(1);
      await userEvent.keyboard(" ");
      document.removeEventListener("keydown", read);
      expect(clicks).toBe(2);
      expect(prevented).toEqual([true, true]);
    });

    it("stays still on a key that another listener cancelled", async () => {
      const el = mount("<swell-link>Sign in</swell-link>");
      let clicks = 0;
      el.addEventListener("click", () => clicks++);
      const cancel = (event: Event) => event.preventDefault();
      document.addEventListener("keydown", cancel, { capture: true });
      el.focus();
      await userEvent.keyboard("{Enter}");
      await userEvent.keyboard(" ");
      document.removeEventListener("keydown", cancel, { capture: true });
      expect(clicks).toBe(0);
    });

    it("forgets a Space press that loses the focus before the key comes up", () => {
      const el = mount("<swell-link>Sign in</swell-link>");
      let clicks = 0;
      el.addEventListener("click", () => clicks++);
      const key = (type: string) =>
        el.dispatchEvent(
          new KeyboardEvent(type, { key: " ", bubbles: true, composed: true }),
        );
      el.focus();
      key("keydown");
      el.blur();
      key("keyup");
      expect(clicks).toBe(0);
    });

    it("never submits the form around it", async () => {
      const form = mount<HTMLFormElement>(
        "<form><swell-link>Change</swell-link></form>",
      );
      let submits = 0;
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        submits++;
      });
      await userEvent.click(page.getByRole("button", { name: "Change" }));
      (form.querySelector("swell-link") as HTMLElement).focus();
      await userEvent.keyboard("{Enter}");
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(submits).toBe(0);
    });

    it("leaves target and rel to the anchor", () => {
      const el = mount(
        '<swell-link target="_blank" rel="noopener">Terms</swell-link>',
      );
      expect(link(el).hasAttribute("target")).toBe(false);
      expect(link(el).hasAttribute("rel")).toBe(false);
      el.setAttribute("href", "/terms");
      expect([anchor(el).target, anchor(el).rel]).toEqual([
        "_blank",
        "noopener",
      ]);
    });

    it("gives its role and tab stop to the anchor as its href comes, and takes them back as it goes", () => {
      const el = mount("<swell-link>Sign in</swell-link>");
      expect([el.getAttribute("role"), el.getAttribute("tabindex")]).toEqual([
        "button",
        "0",
      ]);
      el.setAttribute("href", "/sign-in");
      expect([el.hasAttribute("role"), el.hasAttribute("tabindex")]).toEqual([
        false,
        false,
      ]);
      el.removeAttribute("href");
      expect([el.getAttribute("role"), el.getAttribute("tabindex")]).toEqual([
        "button",
        "0",
      ]);
    });

    it("keeps a role and a tabindex of the host's own", () => {
      const el = mount(
        '<swell-link role="menuitem" tabindex="-1">Sign in</swell-link>',
      );
      el.setAttribute("href", "/sign-in");
      el.removeAttribute("href");
      expect([el.getAttribute("role"), el.getAttribute("tabindex")]).toEqual([
        "menuitem",
        "-1",
      ]);
    });

    it("turns into an anchor and back as its href comes and goes, keeping its content", async () => {
      const el = mount(
        '<swell-link><svg slot="start" viewBox="0 0 24 24" aria-hidden="true"></svg>Back</swell-link>',
      );
      el.setAttribute("href", "/cart");
      expect(link(el)).toBe(anchor(el));
      expect(anchor(el).getAttribute("href")).toBe("/cart");
      await expect
        .element(page.getByRole("link", { name: "Back" }))
        .toBeInTheDocument();
      el.removeAttribute("href");
      expect(anchor(el)).toBeNull();
      expect(
        (
          link(el).querySelector('slot[name="start"]') as HTMLSlotElement
        ).assignedElements(),
      ).toEqual([el.querySelector("svg")]);
      expect(el.matches(":state(start-content)")).toBe(true);
      await expect.element(page.getByRole("button", { name: "Back" })).toBe(el);
      el.querySelector("svg")?.remove();
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(el.matches(":state(start-content)")).toBe(false);
    });

    it("keeps the focus when its href comes or goes while it has the focus", () => {
      const el = mount("<swell-link>Sign in</swell-link>");
      el.focus();
      expect(document.activeElement).toBe(el);
      el.setAttribute("href", "/sign-in");
      expect(el.shadowRoot?.activeElement).toBe(anchor(el));
      el.removeAttribute("href");
      expect(document.activeElement).toBe(el);
      expect(el.shadowRoot?.activeElement).toBeNull();
    });

    it("looks like a link in the text around it", () => {
      const el = mount(
        '<p style="font: 13px / 20px serif">Have an account? <swell-link>Sign in</swell-link></p>',
      ).querySelector("swell-link") as HTMLElement;
      const style = getComputedStyle(link(el));
      expect(style.color).toBe(ACCENT);
      expect(style.textDecorationLine).toBe("underline");
      expect([style.fontSize, style.lineHeight, style.fontFamily]).toEqual([
        "13px",
        "20px",
        "serif",
      ]);
      expect(style.backgroundColor).toBe("rgba(0, 0, 0, 0)");
      expect([style.borderTopStyle, style.paddingLeft]).toEqual([
        "none",
        "0px",
      ]);
      expect(style.cursor).toBe("pointer");
    });

    it("shows the focus outline from the focus tokens around its text, not around the host", async () => {
      tabFromField();
      const el = mount("<swell-link>Sign in</swell-link>");
      await userEvent.tab();
      expect(getComputedStyle(link(el)).outlineWidth).toBe("2px");
      expect(getComputedStyle(link(el)).outlineColor).toBe(ACCENT);
      expect(getComputedStyle(el).outlineStyle).toBe("none");
    });
  });

  describe("icons", () => {
    const icon = (slot: string) =>
      `<svg slot="${slot}" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"></path></svg>`;
    const box = (node: Element) => node.getBoundingClientRect();
    const middle = (node: Element) => (box(node).top + box(node).bottom) / 2;
    const text = (el: Element) => {
      const range = document.createRange();
      range.selectNodeContents(
        [...el.childNodes].find(
          (node) => node.nodeType === Node.TEXT_NODE,
        ) as Node,
      );
      return range.getBoundingClientRect();
    };

    it.each([
      [13, 15, 6],
      [20, 22, 13],
    ])(
      "draws its icons in %ipx text at %ipx, %ipx from the text, centered on it",
      (size, side, gap) => {
        const el = mount(
          `<swell-link href="/back" style="font-size: ${size}px">${icon("start")}Back${icon("end")}</swell-link>`,
        );
        const start = el.querySelector('[slot="start"]') as SVGElement;
        const end = el.querySelector('[slot="end"]') as SVGElement;
        for (const svg of [start, end]) {
          expect([box(svg).width, box(svg).height]).toEqual([side, side]);
          expect(
            Math.abs(middle(svg) - middle(anchor(el))),
          ).toBeLessThanOrEqual(0.5);
        }
        expect(
          Math.abs(text(el).left - box(start).right - gap),
        ).toBeLessThanOrEqual(0.5);
        expect(
          Math.abs(box(end).left - text(el).right - gap),
        ).toBeLessThanOrEqual(0.5);
      },
    );

    it("sets start-content and end-content while it has that content", async () => {
      const el = mount(
        `<swell-link href="/back">${icon("start")}Back</swell-link>`,
      );
      expect(el.matches(":state(start-content)")).toBe(true);
      expect(el.matches(":state(end-content)")).toBe(false);
      el.insertAdjacentHTML("beforeend", icon("end"));
      el.querySelector('[slot="start"]')?.remove();
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(el.matches(":state(start-content)")).toBe(false);
      expect(el.matches(":state(end-content)")).toBe(true);
    });

    it("keeps its text on the baseline of the text around it", () => {
      const line = mount(
        `<p style="font-size: 13px">Before <swell-link href="/back">${icon("start")}Back</swell-link></p>`,
      );
      const link = line.querySelector("swell-link") as HTMLElement;
      const around = document.createRange();
      around.selectNodeContents(line.firstChild as Node);
      expect(
        Math.abs(text(link).bottom - around.getBoundingClientRect().bottom),
      ).toBeLessThanOrEqual(0.5);
    });

    it("lets a link without icons wrap with its text", () => {
      const el = mount(
        '<div style="width: 120px"><swell-link href="/terms">Read the terms of service before you pay</swell-link></div>',
      ).firstElementChild as HTMLElement;
      expect(getComputedStyle(anchor(el)).display).toBe("inline");
      expect(anchor(el).getClientRects().length).toBeGreaterThan(1);
    });

    it("ignores a hidden icon", async () => {
      const el = mount(
        `<div style="width: 120px"><swell-link href="/terms">Read the terms of service before you pay${icon("end").replace('slot="end"', 'slot="end" hidden')}</swell-link></div>`,
      ).firstElementChild as HTMLElement;
      expect(el.matches(":state(end-content)")).toBe(false);
      expect(anchor(el).getClientRects().length).toBeGreaterThan(1);
      el.querySelector("svg")?.removeAttribute("hidden");
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(el.matches(":state(end-content)")).toBe(true);
    });

    it("puts an end icon on the left in RTL", () => {
      const el = mount(
        `<div dir="rtl" style="font-size: 13px"><swell-link href="/next">Next${icon("end")}</swell-link></div>`,
      ).firstElementChild as HTMLElement;
      const svg = el.querySelector('[slot="end"]') as SVGElement;
      expect(box(svg).width).toBe(15);
      expect(box(svg).right).toBeLessThanOrEqual(text(el).left + 0.5);
    });

    it.skipIf(!tabReachesLinks)(
      "takes focus with Tab with its icons",
      async () => {
        tabFromField();
        const el = mount(
          `<swell-link href="/back">${icon("start")}Back</swell-link>`,
        );
        await userEvent.tab();
        expect(document.activeElement).toBe(el);
      },
    );
  });

  describe("appearance", () => {
    const link = (el: Element) =>
      el.shadowRoot?.querySelector('[part="link"]') as HTMLElement;
    const inText = (attributes: string) =>
      mount(
        `<p style="font: 16px / 30px serif">Shipping to Ada. <swell-link ${attributes}>Change</swell-link></p>`,
      ).querySelector("swell-link") as HTMLElement;

    it("keeps the words of a plain link apart when its text holds elements", () => {
      const el = mount(
        '<swell-link appearance="plain">Add <b>apartment</b></swell-link>',
      );
      const range = document.createRange();
      range.selectNodeContents(el.firstChild as Node);
      const gap =
        (el.querySelector("b") as Element).getBoundingClientRect().left -
        range.getBoundingClientRect().right;
      expect(gap).toBeGreaterThan(2);
    });

    it.each([
      ["xsmall", 12],
      ["medium", 13],
      ["xlarge", 17],
    ])(
      "takes a plain link's text from size %s, %spx, with an icon 2px larger, and leaves a link in text in its font",
      (size, text) => {
        const el = mount(
          `<swell-link appearance="plain" size="${size}"><svg slot="start" viewBox="0 0 24 24" aria-hidden="true"></svg>Add apartment</swell-link>`,
        );
        const style = getComputedStyle(link(el));
        expect([style.fontSize, style.columnGap]).toEqual([
          `${text}px`,
          `${text - 7}px`,
        ]);
        expect(
          (el.querySelector("svg") as SVGElement).getBoundingClientRect().width,
        ).toBe(text + 2);
        expect(
          getComputedStyle(link(inText(`href="/a" size="${size}"`))).fontSize,
        ).toBe("16px");
      },
    );

    it("draws a plain link without an underline, in the link font, at least 24px high", () => {
      for (const attributes of [
        'href="/a" appearance="plain"',
        'appearance="plain"',
      ]) {
        const el = inText(attributes);
        const style = getComputedStyle(link(el));
        expect(el.matches(":state(plain)")).toBe(true);
        expect(style.textDecorationLine).toBe("none");
        expect([style.fontSize, style.fontWeight]).toEqual(["13px", "600"]);
        expect(style.fontFamily).toBe(
          probe("var(--swell-font-family)", "font-family"),
        );
        expect(style.display).toBe("inline-flex");
        expect(link(el).getBoundingClientRect().height).toBeGreaterThanOrEqual(
          24,
        );
        el.parentElement?.remove();
      }
    });

    it("keeps an icon of a plain link in the middle, 6px from the text", () => {
      const el = mount(
        '<swell-link appearance="plain"><svg slot="start" viewBox="0 0 24 24" aria-hidden="true"></svg>Add apartment</swell-link>',
      );
      const svg = (
        el.querySelector("svg") as SVGElement
      ).getBoundingClientRect();
      const frame = link(el).getBoundingClientRect();
      expect(svg.width).toBe(15);
      expect(
        Math.abs(svg.top + svg.height / 2 - (frame.top + frame.height / 2)),
      ).toBeLessThanOrEqual(0.5);
      expect(getComputedStyle(link(el)).columnGap).toBe("6px");
    });

    it("draws a link in the font of its text, underlined, without the attribute or with underline", () => {
      for (const attributes of [
        'href="/a"',
        'href="/a" appearance="underline"',
      ]) {
        const el = inText(attributes);
        const style = getComputedStyle(link(el));
        expect(el.matches(":state(plain)")).toBe(false);
        expect(style.textDecorationLine).toBe("underline");
        expect([style.fontSize, style.fontFamily, style.display]).toEqual([
          "16px",
          "serif",
          "inline",
        ]);
        el.parentElement?.remove();
      }
    });

    it("takes the plain appearance from its attribute only", () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      configure({ components: { link: { appearance: "plain" } } as never });
      const el = inText('href="/a"');
      expect(el.matches(":state(plain)")).toBe(false);
      expect(getComputedStyle(link(el)).textDecorationLine).toBe("underline");
      expect(warn).toHaveBeenCalled();
      warn.mockRestore();
    });

    it("takes the font of plain links from the configuration", () => {
      configure({
        control: { font: { size: "16px" } },
        components: { link: { font: { weight: 700 } } },
      });
      const style = getComputedStyle(link(inText('appearance="plain"')));
      expect([style.fontSize, style.fontWeight]).toEqual(["15px", "700"]);
    });
  });
});
