import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { mount, tabFromField } from "../../../testing/probe.ts";
import type { SwellDialog } from "../dialog/dialog.ts";
import "../dialog/dialog.ts";
import type { SwellToast } from "./toast.ts";
import "./toast.ts";

const mountToast = (attributes = "") =>
  mount<SwellToast>(`<swell-toast ${attributes}></swell-toast>`);

/** The box of the messages, in the element or in the dialog it moved into. */
function boxOf(root: ParentNode = document): HTMLElement | null {
  for (const each of root.querySelectorAll("*")) {
    const { shadowRoot } = each;
    if (!shadowRoot) continue;
    if (each.matches('[popover="manual"]')) return each as HTMLElement;
    const found = boxOf(shadowRoot);
    if (found) return found;
  }
  return null;
}
const box = () => boxOf() as HTMLElement;
const inside = (selector: string) => [
  ...(box().shadowRoot?.querySelectorAll<HTMLElement>(selector) ?? []),
];
/** The messages on show, from the oldest. */
const texts = () =>
  inside(".toast:not([inert]) .text").map((each) => each.textContent);
const button = (name: string, index = 0) =>
  inside(`.toast:not([inert]) .${name}`)[index] as HTMLElement;
const later = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const place = (element: Element) => element.getBoundingClientRect();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(async () => {
  vi.useRealTimers();
  document.body.replaceChildren();
  // Playwright's pointer stays where the last press was.
  await userEvent.unhover(document.body);
  await page.viewport(800, 600);
});

describe("swell-toast", () => {
  describe("show()", () => {
    it("shows a message at the bottom of the window for 5 seconds", async () => {
      const el = mountToast();
      expect(box().matches(":popover-open")).toBe(false);
      el.show("Booking added");
      expect(texts()).toEqual(["Booking added"]);
      expect(box().matches(":popover-open")).toBe(true);
      expect(place(box()).bottom).toBe(innerHeight - 16);
      await later(4999);
      expect(texts()).toEqual(["Booking added"]);
      await later(1);
      expect(texts()).toEqual([]);
    });

    it("keeps a danger until it is closed, and a message as long as duration says", async () => {
      const el = mountToast();
      el.show("Failed", { type: "danger" });
      el.show("Soon gone", { duration: 1000 });
      el.show("Stays", { duration: 0 });
      await later(1000);
      expect(texts()).toEqual(["Failed", "Stays"]);
      await later(60_000);
      expect(texts()).toEqual(["Failed", "Stays"]);
      button("close").click();
      expect(texts()).toEqual(["Stays"]);
    });

    it("keeps a message with a duration no timer holds", async () => {
      mountToast().show("Stays", { duration: 2 ** 31 });
      await later(60_000);
      expect(texts()).toEqual(["Stays"]);
    });

    it("gives a danger its own duration", async () => {
      mountToast().show("Failed", { type: "danger", duration: 100 });
      await later(100);
      expect(texts()).toEqual([]);
    });

    it("returns the function that closes the message", () => {
      const el = mountToast();
      const close = el.show("Uploading…", { duration: 0 });
      el.show("Other");
      close();
      close();
      expect(texts()).toEqual(["Other"]);
    });

    it("draws an icon for a type and none without one", () => {
      const el = mountToast();
      el.show("Plain");
      expect(inside(".toast > svg")).toEqual([]);
      for (const type of ["success", "warning", "danger"] as const)
        el.show(type, { type });
      expect(inside(".toast:not([inert]) > svg").length).toBe(3);
    });

    it("shows markup as text", () => {
      mountToast().show('<img src="x" onerror="alert(1)">');
      expect(texts()).toEqual(['<img src="x" onerror="alert(1)">']);
      expect(inside("img")).toEqual([]);
    });

    it("shows nothing for an empty message, or off the page", () => {
      const el = mountToast();
      el.show("  ");
      el.show(undefined as unknown as string);
      expect(texts()).toEqual([]);
      el.remove();
      expect(() => el.show("Gone")()).not.toThrow();
    });
  });

  describe("action", () => {
    it("runs once, closes the message, and gives it 10 seconds", async () => {
      const el = mountToast();
      const onClick = vi.fn();
      el.show("Deleted", { action: { label: "Undo", onClick } });
      await later(9999);
      expect(button("action").textContent).toBe("Undo");
      button("action").click();
      button("action")?.click();
      expect(onClick).toHaveBeenCalledTimes(1);
      expect(texts()).toEqual([]);
    });
  });

  describe("several messages", () => {
    it("shows three at most, the newest at the bottom, and drops the oldest that isn't a danger", () => {
      const el = mountToast();
      el.show("Failed", { type: "danger" });
      el.show("One");
      el.show("Two");
      expect(texts()).toEqual(["Failed", "One", "Two"]);
      el.show("Three");
      expect(texts()).toEqual(["Failed", "Two", "Three"]);
      const [first, , last] = inside(".toast:not([inert])");
      expect(place(last as Element).top).toBeGreaterThan(
        place(first as Element).bottom,
      );
      for (const text of ["A", "B", "C"]) el.show(text, { type: "danger" });
      expect(texts()).toEqual(["A", "B", "C"]);
      el.show("After", { type: "success" });
      expect(texts()).toEqual(["B", "C", "After"]);
    });

    it("starts a message that shows already over", async () => {
      const el = mountToast();
      el.show("Saved");
      await later(3000);
      el.show("Other", { duration: 0 });
      el.show("Saved");
      expect(texts()).toEqual(["Other", "Saved"]);
      await later(3000);
      expect(texts()).toEqual(["Other", "Saved"]);
      await later(2000);
      expect(texts()).toEqual(["Other"]);
    });
  });

  describe("waiting", () => {
    it("stays while the pointer is on the messages", async () => {
      const el = mountToast();
      el.show("Saved");
      await later(3000);
      box().dispatchEvent(new PointerEvent("pointerenter"));
      await later(60_000);
      expect(texts()).toEqual(["Saved"]);
      box().dispatchEvent(new PointerEvent("pointerleave"));
      await later(4999);
      expect(texts()).toEqual(["Saved"]);
      await later(1);
      expect(texts()).toEqual([]);
    });

    it("stays while the focus is on the messages, which goes back as they close", async () => {
      const field = tabFromField();
      const el = mountToast();
      el.show("One");
      el.show("Two");
      button("close").focus();
      await later(60_000);
      expect(texts()).toEqual(["One", "Two"]);
      button("close").click();
      expect(texts()).toEqual(["Two"]);
      expect(box().shadowRoot?.activeElement).toBe(button("close"));
      button("close").click();
      expect(document.activeElement).toBe(field);
    });

    it("goes on once the focus left the messages", async () => {
      const field = tabFromField();
      mountToast().show("Saved");
      button("close").focus();
      await later(60_000);
      field.focus();
      await later(5000);
      expect(texts()).toEqual([]);
    });

    it("lets presses beside a message through to the page", () => {
      const el = mountToast();
      el.show("Saved");
      const { left, top } = place(inside(".toast")[0] as Element);
      const beside = document.elementFromPoint(left - 40, top + 4);
      expect(beside?.closest("swell-toast") ?? null).toBeNull();
    });
  });

  describe("announcement", () => {
    it("is a status, and an alert for a danger", async () => {
      const el = mountToast();
      el.show("Saved", { type: "success" });
      el.show("Failed", { type: "danger" });
      await later(100);
      expect(
        inside(".announcement").map((each) => [
          each.getAttribute("role"),
          each.textContent,
        ]),
      ).toEqual([
        ["status", "Saved"],
        ["alert", "Failed"],
      ]);
      await later(7000);
      expect(inside(".announcement")).toEqual([]);
    });
  });

  describe("names", () => {
    it("names the close button from close-label", () => {
      mountToast().show("Saved", { duration: 0 });
      expect(button("close").getAttribute("aria-label")).toBe("Close");
      document.body.replaceChildren();
      mountToast('close-label="Fermer"').show("Saved", { duration: 0 });
      expect(button("close").getAttribute("aria-label")).toBe("Fermer");
    });
  });

  describe("over a dialog", () => {
    const openDialog = (heading: string) => {
      const el = mount<SwellDialog>(
        `<swell-dialog heading="${heading}"><input></swell-dialog>`,
      );
      el.show();
      return el;
    };
    /** Whether the message takes a press: it is on top and not inert. */
    const reachable = () => {
      for (const each of document.getAnimations()) each.finish();
      const { left, top, width, height } = place(button("close"));
      const [x, y] = [left + width / 2, top + height / 2];
      let hit = document.elementFromPoint(x, y);
      while (hit?.shadowRoot && !hit.matches("swell-button"))
        hit = hit.shadowRoot.elementFromPoint(x, y);
      return button("close").contains(hit);
    };

    it("stays above one that opens before or after it, and one over another", () => {
      const el = mountToast();
      const first = openDialog("One");
      el.show("Failed", { type: "danger" });
      expect(reachable()).toBe(true);
      const second = openDialog("Two");
      expect(reachable()).toBe(true);
      second.close();
      expect(reachable()).toBe(true);
      first.remove();
      expect(reachable()).toBe(true);
      expect(texts()).toEqual(["Failed"]);
      button("close").click();
      expect(texts()).toEqual([]);
    });

    it("lets a message go that moved from under the pointer, of which WebKit tells nothing", async () => {
      const el = mountToast();
      el.show("Saved");
      box().dispatchEvent(new PointerEvent("pointerenter"));
      openDialog("One");
      await later(5000);
      expect(texts()).toEqual([]);
    });

    it("shows at the top over a phone's dialog, a sheet at the bottom", async () => {
      await page.viewport(375, 640);
      const el = mountToast();
      const dialog = openDialog("One");
      el.show("Failed", { type: "danger" });
      expect(place(box()).top).toBe(16);
      dialog.close();
      expect(place(box()).bottom).toBe(624);
    });

    it("a press on a message leaves the dialog open", async () => {
      vi.useRealTimers();
      const el = mountToast();
      const dialog = openDialog("One");
      el.show("Failed", { type: "danger" });
      await userEvent.click(page.getByText("Failed").first());
      expect(dialog.open).toBe(true);
      await userEvent.click(button("close"));
      expect(texts()).toEqual([]);
      expect(dialog.open).toBe(true);
    });
  });

  describe("long text", () => {
    it.each([320, 800])("stays in a window %ipx wide", async (width) => {
      await page.viewport(width, 600);
      const el = mountToast();
      el.show("Unbreakable".repeat(90), {
        action: { label: "Undo everything", onClick: () => {} },
      });
      const toast = inside(".toast")[0] as HTMLElement;
      expect(place(toast).left).toBeGreaterThanOrEqual(16);
      expect(place(toast).right).toBeLessThanOrEqual(width - 16);
      expect(place(toast).width).toBeLessThanOrEqual(460);
      expect(toast.scrollWidth).toBeLessThanOrEqual(toast.clientWidth);
      expect(place(toast).height).toBeLessThan(300);
    });
  });

  it("forgets its messages as it leaves the page", async () => {
    const el = mountToast();
    el.show("Saved");
    el.remove();
    await later(5000);
    document.body.append(el);
    expect(texts()).toEqual([]);
    el.show("Again");
    expect(texts()).toEqual(["Again"]);
  });
});
