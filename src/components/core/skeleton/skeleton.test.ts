import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import {
  mount,
  mountZoomed,
  probe,
  snapsBorders,
  tabFromField,
} from "../../../testing/probe.ts";
import "./skeleton.ts";

/** Mounts skeleton markup in a 300px column and returns its first skeleton. */
const skeleton = (html = "<swell-skeleton></swell-skeleton>", dir = "ltr") =>
  mount(`<div dir="${dir}" style="width: 300px">${html}</div>`).querySelector(
    "swell-skeleton",
  ) as HTMLElement;
const CARD =
  '<swell-skeleton appearance="card"><swell-skeleton style="width: 38%"></swell-skeleton><swell-skeleton style="width: 14%"></swell-skeleton></swell-skeleton>';

afterEach(() => {
  document.body.replaceChildren();
  configure({});
});

describe("swell-skeleton", () => {
  it("is a 10px bar as wide as its container, with a gradient", () => {
    const el = skeleton();
    const box = el.getBoundingClientRect();
    expect([box.width, box.height]).toEqual([300, 10]);
    const style = getComputedStyle(el);
    expect(style.borderTopLeftRadius).toBe("999px");
    expect(style.backgroundImage).toContain("linear-gradient");
  });

  it("takes the width the host gives it", () => {
    const el = skeleton(
      '<swell-skeleton style="width: 56px"></swell-skeleton>',
    );
    expect(el.getBoundingClientRect().width).toBe(56);
  });

  it("shimmers at linear speed, without end, for three slow durations", () => {
    configure({ motion: { duration: { slow: "20s" } } });
    const el = skeleton();
    const [shimmer] = el.getAnimations();
    const effect = shimmer?.effect as KeyframeEffect | undefined;
    expect(effect?.getTiming().duration).toBe(60000);
    expect(effect?.getTiming().iterations).toBe(Infinity);
    expect(effect?.getKeyframes()[0]?.easing).toBe("linear");
  });

  it("shimmers the other way in RTL", () => {
    const el = skeleton(undefined, "rtl");
    expect(getComputedStyle(el).animationDirection).toBe("reverse");
  });

  it("stands still under reduced motion", () => {
    configure({ motion: { duration: { slow: "0ms" } } });
    expect(skeleton().getAnimations()).toHaveLength(0);
  });

  it("is hidden from screen readers unless the host says otherwise, and takes no focus", async () => {
    tabFromField();
    const el = skeleton();
    expect(el.getAttribute("aria-hidden")).toBe("true");
    const shown = mount(
      '<swell-skeleton aria-hidden="false"></swell-skeleton>',
    );
    expect(shown.getAttribute("aria-hidden")).toBe("false");
    const after = mount<HTMLInputElement>('<input aria-label="After">');
    await userEvent.tab();
    expect(document.activeElement).toBe(after);
  });

  describe("card", () => {
    it("is the 48px frame of an option card, without a shimmer", () => {
      const el = skeleton(CARD);
      expect(el.matches(":state(card)")).toBe(true);
      expect(el.getBoundingClientRect().height).toBe(48);
      const style = getComputedStyle(el);
      expect(style.borderTopColor).toBe(
        probe("var(--swell-color-border)", "border-top-color"),
      );
      expect(style.backgroundImage).toBe("none");
      expect(el.getAnimations()).toHaveLength(0);
    });

    it.skipIf(snapsBorders)("draws its border 1.5px wide", () => {
      const el = mountZoomed(CARD);
      expect(getComputedStyle(el).borderTopWidth).toBe("1.5px");
    });

    it("takes the radius of option cards", () => {
      configure({ components: { radio: { border: { radius: "12px" } } } });
      expect(getComputedStyle(skeleton(CARD)).borderTopLeftRadius).toBe("12px");
    });

    it("puts its bars at its ends, 16px inside, centered", () => {
      const el = skeleton(CARD);
      const box = el.getBoundingClientRect();
      const border = parseFloat(getComputedStyle(el).borderLeftWidth);
      const [first, last] = [...el.querySelectorAll("swell-skeleton")].map(
        (bar) => bar.getBoundingClientRect(),
      ) as [DOMRect, DOMRect];
      expect(first.left - box.left - border).toBeCloseTo(16, 0);
      expect(box.right - border - last.right).toBeCloseTo(16, 0);
      expect(first.top + first.height / 2).toBeCloseTo(
        box.top + box.height / 2,
        0,
      );
    });
  });
});
