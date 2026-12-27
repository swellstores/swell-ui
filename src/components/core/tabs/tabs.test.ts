import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import {
  emulatesForcedColors,
  inForcedColors,
  mount,
  probe,
  tabFromField,
} from "../../../testing/probe.ts";
import "../link/link.ts";
import "./tab.ts";
import type { SwellTabs } from "./tabs.ts";
import "./tabs.ts";

const TABS = (attributes = "", tabs = "") =>
  `<swell-tabs aria-label="Account" ${attributes}>${
    tabs ||
    '<swell-tab value="in" label="Sign in"><input aria-label="Email"></swell-tab><swell-tab value="up" label="Create account"><input aria-label="Password"></swell-tab><swell-tab value="guest" label="Guest" disabled>Guest</swell-tab>'
  }</swell-tabs>`;

const buttons = (el: Element) => [
  ...(el.shadowRoot?.querySelectorAll<HTMLElement>('[role="tab"]') ?? []),
];
const panels = (el: Element) => [...el.querySelectorAll("swell-tab")];
const shown = (el: Element) =>
  panels(el).filter((panel) => panel.checkVisibility());
const tick = () => new Promise((resolve) => setTimeout(resolve));

afterEach(() => {
  configure({});
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe("swell-tabs", () => {
  describe("roles", () => {
    it("is a tab list named by its aria-label, a tab per child named by its label, and the chosen panel", async () => {
      const el = mount<SwellTabs>(TABS());
      await expect
        .element(page.getByRole("tablist", { name: "Account" }))
        .toBeInTheDocument();
      await expect
        .element(page.getByRole("tab", { name: "Sign in", selected: true }))
        .toBeInTheDocument();
      await expect
        .element(page.getByRole("tab", { name: "Create account" }))
        .toHaveAttribute("aria-selected", "false");
      await expect
        .element(page.getByRole("tab", { name: "Guest" }))
        .toHaveAttribute("aria-disabled", "true");
      await expect
        .element(page.getByRole("tabpanel", { name: "Sign in" }))
        .toBeInTheDocument();
      expect(shown(el)).toEqual([panels(el)[0]]);
    });
  });

  it("cuts no tail off the letters of a label", () => {
    const el = mount<SwellTabs>(
      TABS("", '<swell-tab value="ready" label="Ready"></swell-tab>'),
    );
    const label = el.shadowRoot?.querySelector(".label") as HTMLElement;
    const text = document.createRange();
    text.selectNodeContents(label);
    expect(text.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      label.getBoundingClientRect().bottom,
    );
  });

  it("shows the count of a tab after its label, and in its name", async () => {
    const el = mount<SwellTabs>(
      TABS("", '<swell-tab value="late" label="Late" count="12"></swell-tab>'),
    );
    await expect
      .element(page.getByRole("tab", { name: "Late 12", exact: true }))
      .toBeVisible();
    el.firstElementChild?.removeAttribute("count");
    await tick();
    await expect
      .element(page.getByRole("tab", { name: "Late", exact: true }))
      .toBeVisible();
  });

  describe("value", () => {
    it("chooses the tab of its value, else the first one that isn't disabled", () => {
      const el = mount<SwellTabs>(TABS('value="up"'));
      expect(el.value).toBe("up");
      expect(shown(el)).toEqual([panels(el)[1]]);
      const first = mount<SwellTabs>(
        TABS(
          "",
          '<swell-tab label="A" disabled></swell-tab><swell-tab label="B"></swell-tab>',
        ),
      );
      expect(first.value).toBe("B");
    });

    it("takes a value from script and from its attribute", () => {
      const el = mount<SwellTabs>(TABS());
      el.value = "up";
      expect(shown(el)).toEqual([panels(el)[1]]);
      expect(buttons(el)[1]?.getAttribute("aria-selected")).toBe("true");
    });

    it("chooses a tab on a click and fires change once; a disabled tab stays unchosen", async () => {
      const el = mount<SwellTabs>(TABS());
      const change = vi.fn();
      el.addEventListener("change", change);
      await userEvent.click(page.getByRole("tab", { name: "Create account" }));
      await tick();
      expect(el.value).toBe("up");
      expect(change).toHaveBeenCalledTimes(1);
      buttons(el)[2]?.click();
      await tick();
      expect(el.value).toBe("up");
      expect(change).toHaveBeenCalledTimes(1);
    });

    it("asks with a cancellable request before a choice, also for a disabled tab, which stays unchosen", async () => {
      const el = mount<SwellTabs>(TABS('appearance="steps"'));
      const requests: string[] = [];
      const change = vi.fn();
      el.addEventListener("change", change);
      el.addEventListener("request", (event) => {
        const { detail, cancelable, bubbles } = event as CustomEvent<{
          value: string;
        }>;
        expect([cancelable, bubbles]).toEqual([true, true]);
        requests.push(detail.value);
      });
      buttons(el)[2]?.focus();
      await userEvent.keyboard("{Enter}");
      await tick();
      expect(requests).toEqual(["guest"]);
      expect(el.value).toBe("in");
      const cancel = (event: Event) => event.preventDefault();
      el.addEventListener("request", cancel);
      await userEvent.click(page.getByRole("tab", { name: "Create account" }));
      await tick();
      expect(el.value).toBe("in");
      el.removeEventListener("request", cancel);
      await userEvent.click(page.getByRole("tab", { name: "Create account" }));
      await tick();
      expect(requests).toEqual(["guest", "up", "up"]);
      expect(el.value).toBe("up");
      expect(change).toHaveBeenCalledOnce();
    });

    it("keeps its choice when a listener cancels the press on a tab", async () => {
      const el = mount<SwellTabs>(TABS());
      el.addEventListener("click", (event) => event.preventDefault());
      await userEvent.click(page.getByRole("tab", { name: "Create account" }));
      await tick();
      expect(el.value).toBe("in");
    });

    it("follows its value attribute after the user's choice", async () => {
      const el = mount<SwellTabs>(TABS());
      await userEvent.click(page.getByRole("tab", { name: "Create account" }));
      await tick();
      expect(el.value).toBe("up");
      el.setAttribute("value", "in");
      expect(el.value).toBe("in");
      expect(shown(el)).toEqual([panels(el)[0]]);
    });

    it("takes properties set on a tab, also before it upgrades", () => {
      const tab = document.createElement("swell-tab") as HTMLElement & {
        value: string;
        label: string;
        done: boolean;
        disabled: boolean;
      };
      tab.label = "Contact";
      tab.value = "contact";
      tab.done = true;
      tab.disabled = true;
      expect([
        tab.getAttribute("label"),
        tab.getAttribute("value"),
        tab.hasAttribute("done"),
        tab.hasAttribute("disabled"),
      ]).toEqual(["Contact", "contact", true, true]);
    });

    it("drops the tab of a child that hides or leaves, and renumbers the rest", async () => {
      const el = mount<SwellTabs>(
        TABS(
          'appearance="steps"',
          '<swell-tab value="a" label="A"></swell-tab><swell-tab value="b" label="B"></swell-tab><swell-tab value="c" label="C"></swell-tab>',
        ),
      );
      (panels(el)[1] as HTMLElement).hidden = true;
      expect(buttons(el)).toHaveLength(2);
      expect(
        buttons(el).map(
          (button) => button.querySelector(".number")?.textContent,
        ),
      ).toEqual(["1", "2"]);
      panels(el)[0]?.remove();
      await tick();
      expect(buttons(el)).toHaveLength(1);
      expect(el.value).toBe("c");
    });

    it("follows a tab that changes its label", async () => {
      const el = mount<SwellTabs>(TABS());
      panels(el)[0]?.setAttribute("label", "Log in");
      await expect
        .element(page.getByRole("tab", { name: "Log in" }))
        .toBeInTheDocument();
      el.append(document.createElement("swell-tab"));
      (el.lastElementChild as HTMLElement).setAttribute("label", "More");
      await tick();
      expect(
        buttons(el).map(
          (button) => button.querySelector(".label")?.textContent,
        ),
      ).toEqual(["Log in", "Create account", "Guest", "More"]);
    });
  });

  describe("keyboard", () => {
    it("has one tab stop, the chosen tab, and Tab goes on into its panel", async () => {
      tabFromField();
      const el = mount<SwellTabs>(TABS());
      await userEvent.tab();
      expect(el.shadowRoot?.activeElement).toBe(buttons(el)[0]);
      await userEvent.tab();
      expect(document.activeElement).toBe(el.querySelector("input"));
    });

    it("moves the choice with the arrows, past disabled tabs and around, and to the ends with Home and End", async () => {
      const el = mount<SwellTabs>(TABS());
      buttons(el)[0]?.focus();
      await userEvent.keyboard("{ArrowRight}");
      expect(el.value).toBe("up");
      expect(el.shadowRoot?.activeElement).toBe(buttons(el)[1]);
      await userEvent.keyboard("{ArrowRight}");
      expect(el.value).toBe("in");
      await userEvent.keyboard("{ArrowLeft}");
      expect(el.value).toBe("up");
      await userEvent.keyboard("{Home}");
      expect(el.value).toBe("in");
      await userEvent.keyboard("{End}");
      expect(el.value).toBe("up");
    });

    it("turns the arrows around in RTL", async () => {
      const el = mount(`<div dir="rtl">${TABS()}</div>`)
        .firstElementChild as SwellTabs;
      buttons(el)[0]?.focus();
      await userEvent.keyboard("{ArrowLeft}");
      expect(el.value).toBe("up");
    });

    it("moves on from a disabled tab that has the focus", async () => {
      const el = mount<SwellTabs>(TABS('appearance="steps"'));
      buttons(el)[2]?.focus();
      await userEvent.keyboard("{ArrowRight}");
      expect(el.shadowRoot?.activeElement).toBe(buttons(el)[0]);
    });

    it("moves only the focus in steps, and Enter chooses", async () => {
      const el = mount<SwellTabs>(TABS('appearance="steps"'));
      buttons(el)[0]?.focus();
      await userEvent.keyboard("{ArrowRight}");
      expect(el.value).toBe("in");
      expect(el.shadowRoot?.activeElement).toBe(buttons(el)[1]);
      await userEvent.keyboard("{Enter}");
      await tick();
      expect(el.value).toBe("up");
    });
  });

  describe("look", () => {
    const style = (node: Element, pseudo?: string) =>
      getComputedStyle(node, pseudo);

    it("underlines the chosen tab in the accent by default, over a line under the list", () => {
      const el = mount<SwellTabs>(TABS());
      const list = el.shadowRoot?.querySelector('[role="tablist"]') as Element;
      expect(el.matches(":state(underline)")).toBe(true);
      expect(style(list).borderBottomColor).toBe(
        probe("var(--swell-color-border)", "color"),
      );
      const chosen = buttons(el)[0] as HTMLElement;
      expect(style(chosen, "::after").backgroundColor).toBe(
        probe("var(--swell-color-accent)"),
      );
      expect(style(chosen).color).toBe(
        probe("var(--swell-color-foreground)", "color"),
      );
      expect(style(buttons(el)[1] as Element).color).toBe(
        probe("var(--swell-color-secondary-foreground)", "color"),
      );
      expect(chosen.getBoundingClientRect().height).toBe(48);
    });

    it("takes the height of underlined tabs from tabs.height at its size", () => {
      configure({ components: { tabs: { height: "36px" } } });
      const height = (attributes: string) =>
        (
          buttons(mount<SwellTabs>(TABS(attributes)))[0] as Element
        ).getBoundingClientRect().height;
      expect(height("")).toBe(36);
      expect(height('size="small"')).toBe(40);
    });

    it("pads underlined tabs by tabs.padding and spaces them by tabs.gap, its labels at least the text + 10px apart", () => {
      const spacing = () => {
        const el = mount<SwellTabs>(TABS());
        const list = (
          el.shadowRoot?.querySelector('[role="tablist"]') as Element
        ).getBoundingClientRect();
        const [first, second] = buttons(el).map((tab) =>
          (tab.querySelector(".label") as Element).getBoundingClientRect(),
        );
        return [
          (first as DOMRect).left - list.left,
          (second as DOMRect).left - (first as DOMRect).right,
        ];
      };
      expect(spacing()).toEqual([0, 24]);
      configure({ components: { tabs: { padding: "12px", gap: "2px" } } });
      expect(spacing()).toEqual([12, 26]);
      configure({ components: { tabs: { padding: "4px" } } });
      expect(spacing()).toEqual([4, 24]);
    });

    it("ends the line of the chosen tab tabs.indicator.inset inside its sides, from the start of the list's line on the first tab", async () => {
      configure({
        components: { tabs: { padding: "12px", indicator: { inset: "6px" } } },
      });
      const el = mount<SwellTabs>(TABS());
      const line = (tab: HTMLElement) => {
        const box = tab.getBoundingClientRect();
        const after = style(tab, "::after");
        return [
          parseFloat(after.left),
          box.width - parseFloat(after.left) - parseFloat(after.width),
        ].map((side) => Math.round(side * 10) / 10);
      };
      const [first, second] = buttons(el);
      expect(line(first as HTMLElement)).toEqual([0, 6]);
      el.value = "up";
      await tick();
      expect(line(second as HTMLElement)).toEqual([6, 6]);
    });

    it("outlines a focused segmented tab inside, by the focus width", async () => {
      configure({ focus: { width: "3px" } });
      tabFromField();
      const el = mount<SwellTabs>(TABS('appearance="segmented"'));
      await userEvent.tab();
      const [tab] = buttons(el);
      expect(document.activeElement).toBe(el);
      expect(getComputedStyle(tab as Element).outlineWidth).toBe("3px");
      expect(getComputedStyle(tab as Element).outlineOffset).toBe("-3px");
    });

    it("draws segmented tabs on a track with a marker under the chosen one", () => {
      const el = mount<SwellTabs>(TABS('appearance="segmented" value="up"'));
      const list = el.shadowRoot?.querySelector('[role="tablist"]') as Element;
      const marker = el.shadowRoot?.querySelector(".marker") as Element;
      expect(style(list).backgroundColor).toBe(
        probe("var(--swell-color-secondary-background)"),
      );
      expect(list.getBoundingClientRect().height).toBe(48);
      const box = marker.getBoundingClientRect();
      const tab = (buttons(el)[1] as Element).getBoundingClientRect();
      expect(Math.abs(box.left - tab.left)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(box.width - tab.width)).toBeLessThanOrEqual(0.5);
    });

    it("takes the appearance from the setting, and steps from the attribute only", () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      configure({ components: { tabs: { appearance: "segmented" } } });
      expect(mount(TABS()).matches(":state(segmented)")).toBe(true);
      configure({ components: { tabs: { appearance: "steps" } } as never });
      expect(warn).toHaveBeenCalled();
      expect(mount(TABS()).matches(":state(underline)")).toBe(true);
    });

    it("numbers steps, checks the done ones and fills the line after them", () => {
      const el = mount<SwellTabs>(
        TABS(
          'appearance="steps" value="b"',
          '<swell-tab value="a" label="Contact" done></swell-tab><swell-tab value="b" label="Delivery"></swell-tab><swell-tab value="c" label="Payment"></swell-tab>',
        ),
      );
      const nodes = buttons(el).map(
        (button) => button.querySelector(".node") as HTMLElement,
      );
      expect(nodes.map((node) => node.textContent?.trim())).toEqual([
        "",
        "2",
        "3",
      ]);
      expect(
        (nodes[0]?.querySelector(".check") as Element).checkVisibility(),
      ).toBe(true);
      expect(style(nodes[0] as Element).backgroundColor).toBe(
        probe("var(--swell-color-accent)"),
      );
      expect(style(nodes[1] as Element).borderTopColor).toBe(
        probe("var(--swell-color-accent)", "color"),
      );
      expect(style(nodes[2] as Element).borderTopColor).toBe(
        probe("var(--swell-field-color-border)", "color"),
      );
      const lines = [
        ...(el.shadowRoot?.querySelectorAll(".line") ?? []),
      ] as Element[];
      expect(lines).toHaveLength(2);
      expect(style(lines[0] as Element).backgroundColor).toBe(
        probe("var(--swell-color-accent)"),
      );
      expect(style(lines[1] as Element).backgroundColor).toBe(
        probe("var(--swell-color-border)"),
      );
    });
  });

  describe("done steps", () => {
    const DONE =
      '<swell-tab value="a" label="Contact" done></swell-tab><swell-tab value="b" label="Delivery"></swell-tab>';
    const middle = (node: Element) => {
      const box = node.getBoundingClientRect();
      return [box.left + box.width / 2, box.top + box.height / 2];
    };

    it("names a done step with its label and the group's done-label", async () => {
      mount(TABS('appearance="steps" value="b" done-label="Completed"', DONE));
      await expect
        .element(page.getByRole("tab", { name: "Contact Completed" }))
        .toBeInTheDocument();
      await expect
        .element(page.getByRole("tab", { name: "Delivery", exact: true }))
        .toBeInTheDocument();
    });

    it("names a done vertical step the same way", async () => {
      mount(
        TABS(
          'appearance="steps" orientation="vertical" value="b" done-label="Completed"',
          DONE,
        ),
      );
      await expect
        .element(page.getByRole("button", { name: "Contact Completed" }))
        .toBeInTheDocument();
    });

    it("centers the check in the circle of a done step, in a row and one under another", () => {
      for (const orientation of ["horizontal", "vertical"]) {
        const el = mount<SwellTabs>(
          TABS(
            `appearance="steps" orientation="${orientation}" value="b"`,
            DONE,
          ),
        );
        const root =
          orientation === "vertical"
            ? (panels(el)[0]?.shadowRoot as ShadowRoot)
            : (el.shadowRoot as ShadowRoot);
        const node = root.querySelector(".node") as Element;
        const check = node.querySelector(".check") as Element;
        const [nx = 0, ny = 0] = middle(node);
        const [cx = 0, cy = 0] = middle(check);
        expect(Math.abs(nx - cx)).toBeLessThanOrEqual(0.5);
        expect(Math.abs(ny - cy)).toBeLessThanOrEqual(0.5);
        el.remove();
      }
    });
  });

  describe("vertical steps", () => {
    const STEPS = (attributes = "") =>
      `<swell-tabs aria-label="Checkout" appearance="steps" orientation="vertical" value="delivery" ${attributes}>
        <swell-tab value="contact" label="Contact" done><span slot="summary">anna@example.com</span><swell-link slot="end" appearance="plain">Change</swell-link><input aria-label="Email"></swell-tab>
        <swell-tab value="delivery" label="Delivery"><input aria-label="Address"></swell-tab>
        <swell-tab value="payment" label="Payment" disabled><span slot="summary">Card, PayPal</span><input aria-label="Card"></swell-tab>
      </swell-tabs>`;
    const toggle = (tab: Element) =>
      tab.shadowRoot?.querySelector("button") as HTMLButtonElement;
    const content = (tab: Element) =>
      tab.shadowRoot?.querySelector(".content") as HTMLElement;
    const summary = (tab: Element) =>
      tab.querySelector('[slot="summary"]') as HTMLElement;

    it("is a heading per step holding a button that tells whether its content is open, and no tab list", async () => {
      const el = mount<SwellTabs>(STEPS());
      await expect.element(page.getByRole("tablist")).not.toBeInTheDocument();
      await expect
        .element(page.getByRole("heading", { name: "Delivery", level: 2 }))
        .toBeInTheDocument();
      await expect
        .element(page.getByRole("button", { name: "Delivery", expanded: true }))
        .toBeInTheDocument();
      await expect
        .element(page.getByRole("button", { name: "Contact", expanded: false }))
        .toBeInTheDocument();
      await expect
        .element(page.getByRole("button", { name: "Payment" }))
        .toHaveAttribute("aria-disabled", "true");
      const button = toggle(panels(el)[1] as Element);
      expect(
        button.getRootNode() ===
          content(panels(el)[1] as Element).getRootNode(),
      ).toBe(true);
      expect(button.getAttribute("aria-controls")).toBe("content");
      const [contact, delivery, payment] = panels(el) as HTMLElement[];
      expect(contact?.hasAttribute("role")).toBe(false);
      expect(content(delivery as Element).inert).toBe(false);
      expect(content(contact as Element).inert).toBe(true);
      expect(summary(contact as Element).checkVisibility()).toBe(true);
      expect(summary(payment as Element).checkVisibility()).toBe(true);
    });

    it("marks the open step's button as one that doesn't close it", async () => {
      mount(STEPS());
      await expect
        .element(page.getByRole("button", { name: "Delivery" }))
        .toHaveAttribute("aria-disabled", "true");
      await expect
        .element(page.getByRole("button", { name: "Contact" }))
        .not.toHaveAttribute("aria-disabled");
    });

    it("takes the heading level from level", async () => {
      mount(STEPS('level="3"'));
      await expect
        .element(page.getByRole("heading", { name: "Contact", level: 3 }))
        .toBeInTheDocument();
    });

    it("opens a step from its button and fires change; a disabled one stays closed, and a cancelled press changes nothing", async () => {
      const el = mount<SwellTabs>(STEPS());
      const change = vi.fn();
      el.addEventListener("change", change);
      const [contact, , payment] = panels(el) as HTMLElement[];
      await userEvent.click(page.getByRole("button", { name: "Contact" }));
      await tick();
      expect(el.value).toBe("contact");
      expect(change).toHaveBeenCalledTimes(1);
      expect(summary(contact as Element).checkVisibility()).toBe(false);
      const request = vi.fn();
      el.addEventListener("request", request);
      toggle(payment as Element).click();
      await tick();
      expect(el.value).toBe("contact");
      expect(request.mock.calls[0]?.[0].detail).toEqual({ value: "payment" });
      el.addEventListener("click", (event) => event.preventDefault());
      await userEvent.click(page.getByRole("button", { name: "Delivery" }));
      await tick();
      expect(el.value).toBe("contact");
    });

    it("moves with Tab between the step buttons and into the open content, and opens a step on Enter", async () => {
      tabFromField();
      const el = mount<SwellTabs>(STEPS());
      const [contact, delivery] = panels(el) as HTMLElement[];
      await userEvent.tab();
      expect(contact?.shadowRoot?.activeElement).toBe(
        toggle(contact as Element),
      );
      await userEvent.tab();
      expect(document.activeElement).toBe(contact?.querySelector("swell-link"));
      await userEvent.tab();
      expect(delivery?.shadowRoot?.activeElement).toBe(
        toggle(delivery as Element),
      );
      await userEvent.tab();
      expect(document.activeElement).toBe(delivery?.querySelector("input"));
      await userEvent.tab({ shift: true });
      await userEvent.tab({ shift: true });
      await userEvent.tab({ shift: true });
      await userEvent.keyboard("{Enter}");
      await tick();
      expect(el.value).toBe("contact");
    });

    it("numbers its steps, checks the done ones, and joins them with lines that fill after a done step", () => {
      const el = mount<SwellTabs>(STEPS());
      const nodes = panels(el).map(
        (tab) => tab.shadowRoot?.querySelector(".node") as HTMLElement,
      );
      expect(nodes.map((node) => node.textContent?.trim())).toEqual([
        "",
        "2",
        "3",
      ]);
      expect(getComputedStyle(nodes[0] as Element).backgroundColor).toBe(
        probe("var(--swell-color-accent)"),
      );
      const lines = panels(el).map(
        (tab) => tab.shadowRoot?.querySelector(".line") as HTMLElement,
      );
      expect(getComputedStyle(lines[0] as Element).backgroundColor).toBe(
        probe("var(--swell-color-accent)"),
      );
      expect(getComputedStyle(lines[1] as Element).backgroundColor).toBe(
        probe("var(--swell-color-border)"),
      );
      expect((lines[2] as Element).checkVisibility()).toBe(false);
      const label = toggle(panels(el)[1] as Element);
      expect(getComputedStyle(label).fontSize).toBe("20px");
      expect((nodes[1] as Element).getBoundingClientRect().width).toBe(28);
    });

    it("fades a disabled step to half, as every disabled control", () => {
      const el = mount<SwellTabs>(STEPS());
      const payment = panels(el)[2] as Element;
      expect(getComputedStyle(toggle(payment)).opacity).toBe("0.5");
      expect(
        getComputedStyle(payment.shadowRoot?.querySelector(".node") as Element)
          .opacity,
      ).toBe("0.5");
    });

    it("slides a step's content 8px down into place as it opens, as a disclosure's", () => {
      const el = mount<SwellTabs>(STEPS());
      const [contact, delivery] = panels(el) as Element[];
      const clip = (tab: Element) =>
        content(tab).querySelector(".clip") as Element;
      expect(getComputedStyle(clip(contact as Element)).transform).toBe(
        "matrix(1, 0, 0, 1, 0, -8)",
      );
      expect(getComputedStyle(clip(delivery as Element)).transform).toBe(
        "none",
      );
      expect(
        getComputedStyle(clip(delivery as Element)).transitionProperty,
      ).toBe("transform");
    });

    it("turns into a row of steps and back as its orientation changes", async () => {
      const el = mount<SwellTabs>(STEPS());
      el.setAttribute("orientation", "horizontal");
      await expect
        .element(page.getByRole("tablist", { name: "Checkout" }))
        .toBeInTheDocument();
      expect(shown(el)).toEqual([panels(el)[1]]);
      el.setAttribute("orientation", "vertical");
      await expect.element(page.getByRole("tablist")).not.toBeInTheDocument();
      expect(shown(el)).toHaveLength(3);
    });

    it("draws only steps vertically: other appearances stay a tab list", async () => {
      mount(TABS('orientation="vertical"'));
      await expect
        .element(page.getByRole("tablist", { name: "Account" }))
        .toBeInTheDocument();
    });
  });

  it("sets the label of a vertical step in the heading font", () => {
    configure({
      font: { heading: { family: "Georgia", weight: 400 } },
    });
    const el = mount(
      '<swell-tabs appearance="steps" orientation="vertical"><swell-tab label="Contact"></swell-tab></swell-tabs>',
    );
    const label = el
      .querySelector("swell-tab")
      ?.shadowRoot?.querySelector("button") as Element;
    expect(getComputedStyle(label).fontFamily).toBe("Georgia");
    expect(getComputedStyle(label).fontWeight).toBe("400");
  });

  it.skipIf(!emulatesForcedColors)(
    "draws the chosen segmented tab in the highlight colors, its focus ring too, without a backplate or a fade",
    () =>
      inForcedColors(async () => {
        tabFromField();
        const el = mount<SwellTabs>(TABS('appearance="segmented"'));
        await userEvent.tab();
        const chosen = buttons(el)[0] as Element;
        expect(chosen.matches(":focus-visible")).toBe(true);
        const style = getComputedStyle(chosen);
        expect(style.forcedColorAdjust).toBe("none");
        expect(style.color).toBe(probe("HighlightText", "color"));
        expect(style.outlineColor).toBe(probe("HighlightText", "color"));
        expect(style.transitionDuration).toBe("0s");
        const marker = el.shadowRoot?.querySelector(".marker") as Element;
        expect(getComputedStyle(marker).transitionDuration).toBe("0s");
      }),
  );
});
