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
  it("is a 10px bar as wide as its container, with a gradient three times its width", () => {
    const el = skeleton();
    const box = el.getBoundingClientRect();
    expect([box.width, box.height]).toEqual([300, 10]);
    const style = getComputedStyle(el);
    expect(style.borderTopLeftRadius).toBe("999px");
    expect(style.backgroundImage).toContain("linear-gradient");
    expect(style.backgroundSize).toBe("300% 100%");
  });

  it.each([
    ["xsmall", 8, 32, 14],
    ["medium", 10, 48, 16],
    ["xlarge", 14, 64, 20],
  ])(
    "takes size %s: a %spx bar, a card %spx high with %spx sides",
    (size, bar, height, side) => {
      expect(
        skeleton(
          `<swell-skeleton size="${size}"></swell-skeleton>`,
        ).getBoundingClientRect().height,
      ).toBe(bar);
      const card = skeleton(
        CARD.replaceAll("<swell-skeleton ", `<swell-skeleton size="${size}" `),
      );
      expect(card.getBoundingClientRect().height).toBe(height);
      expect(getComputedStyle(card).paddingLeft).toBe(`${side}px`);
      for (const inner of card.querySelectorAll("swell-skeleton"))
        expect(inner.getBoundingClientRect().height).toBe(bar);
    },
  );

  it("shimmers between the border color and the quiet background", () => {
    configure({
      color: {
        border: "#112233",
        variant: { secondary: { background: "#445566" } },
      },
    });
    const image = getComputedStyle(skeleton()).backgroundImage;
    expect(image).toContain("rgb(17, 34, 51)");
    expect(image).toContain("rgb(68, 85, 102)");
  });

  it("fills a flex row too", () => {
    const el = mount(
      '<div style="display: flex; width: 300px"><swell-skeleton></swell-skeleton></div>',
    ).querySelector("swell-skeleton") as HTMLElement;
    expect(el.getBoundingClientRect().width).toBe(300);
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
    const [from, to] = effect?.getKeyframes() ?? [];
    expect(from?.easing).toBe("linear");
    // Browsers split the animated `background-position` into its X and Y.
    expect(from?.backgroundPositionX).toBe("100%");
    expect(parseFloat(String(to?.backgroundPositionX))).toBe(0);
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
    it("is the frame of an option card at the control height, without a shimmer", () => {
      configure({ control: { height: "52px" } });
      const el = skeleton(CARD);
      expect(el.matches(":state(card)")).toBe(true);
      expect(el.getBoundingClientRect().height).toBe(52);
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

    it("puts its bars at its ends, inside the option padding, centered", () => {
      configure({ control: { font: { size: "18px" } } });
      const el = skeleton(CARD);
      const box = el.getBoundingClientRect();
      const border = parseFloat(getComputedStyle(el).borderLeftWidth);
      const [first, last] = [...el.querySelectorAll("swell-skeleton")].map(
        (bar) => bar.getBoundingClientRect(),
      ) as [DOMRect, DOMRect];
      expect(first.left - box.left - border).toBeCloseTo(20, 0);
      expect(box.right - border - last.right).toBeCloseTo(20, 0);
      expect(first.top + first.height / 2).toBeCloseTo(
        box.top + box.height / 2,
        0,
      );
    });
  });
});
