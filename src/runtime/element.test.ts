import { afterEach, describe, expect, it } from "vitest";
import { configure } from "./config.ts";
import { defineElement } from "./define.ts";
import { SwellFieldElement, SwellShadowElement } from "./element.ts";

class TestShadow extends SwellShadowElement {
  static override group = "button";
  static override appearance = "button";
  static override styles = `
    :host { --_swell-button-color-accent: var(--swell-button-color-accent, var(--swell-color-accent)); color: var(--_swell-button-color-accent); }
  `;
}

class TestField extends SwellFieldElement {
  static override appearance = "field";
  static override styles =
    "swell-test-field input { color: var(--swell-color-accent); }";
  protected override render() {
    this.replaceChildren(document.createElement("input"));
  }
}

/** An element that takes its appearance from its parent, as a radio option does from its group. */
class TestOption extends SwellShadowElement {
  static override group = "button";
  static override appearance = "button";
  protected override appearanceSource(): Element {
    return this.parentElement ?? this;
  }
}

/** An element whose attribute takes an appearance the setting doesn't offer. */
class TestExtra extends SwellShadowElement {
  static override group = "button";
  static override appearance = "button";
  static override appearances = ["segmented"];
}

/** An element whose text takes the button's accent under the pointer, to read the colors a variant gives it there. */
class TestHover extends SwellShadowElement {
  static override group = "button";
  static override appearance = "button";
  static override styles = `
    :host { --_swell-button-hover-color-accent: var(--swell-button-hover-color-accent, var(--swell-button-color-accent, var(--swell-color-accent))); color: var(--_swell-button-hover-color-accent); }
  `;
}

/** An element of a component that takes no variants. */
class TestPlain extends SwellShadowElement {
  static override group = "radio";
  static override appearance = "radio";
}

defineElement("swell-test-shadow", TestShadow);
defineElement("swell-test-plain", TestPlain);
defineElement("swell-test-hover", TestHover);
defineElement("swell-test-extra", TestExtra);
defineElement("swell-test-option", TestOption);
defineElement("swell-test-field", TestField);

const ACCENT = "rgb(58, 102, 245)";
const QUIET = "rgb(106, 107, 111)";

function mount<T extends HTMLElement>(html: string): T {
  const host = document.createElement("div");
  host.innerHTML = html;
  document.body.append(host);
  return host.firstElementChild as T;
}

afterEach(() => {
  document.body.replaceChildren();
  configure({});
});

describe("appearance state", () => {
  it("uses the kit's default without an attribute", () => {
    expect(
      mount("<swell-test-shadow></swell-test-shadow>").matches(
        ":state(filled)",
      ),
    ).toBe(true);
  });

  it("takes the appearance from its appearance source", () => {
    const parent = mount(
      '<div appearance="outline"><swell-test-option></swell-test-option></div>',
    );
    const el = parent.firstElementChild as Element;
    expect(el.matches(":state(outline)")).toBe(true);
    parent.setAttribute("appearance", "plain");
    configure({});
    expect(el.matches(":state(plain)")).toBe(true);
  });

  it("accepts an attribute-only appearance in the attribute alone", () => {
    expect(
      mount(
        '<swell-test-extra appearance="segmented"></swell-test-extra>',
      ).matches(":state(segmented)"),
    ).toBe(true);
    expect(
      mount(
        '<swell-test-shadow appearance="segmented"></swell-test-shadow>',
      ).matches(":state(filled)"),
    ).toBe(true);
  });

  it("follows the appearance attribute", () => {
    const el = mount(
      '<swell-test-shadow appearance="outline"></swell-test-shadow>',
    );
    expect(el.matches(":state(outline)")).toBe(true);
    expect(el.matches(":state(filled)")).toBe(false);
  });

  it("ignores an unknown appearance", () => {
    expect(
      mount(
        '<swell-test-shadow appearance="ghost"></swell-test-shadow>',
      ).matches(":state(filled)"),
    ).toBe(true);
  });

  it("takes the variant's setting", () => {
    const el = mount(
      '<swell-test-shadow variant="secondary"></swell-test-shadow>',
    );
    expect(el.matches(":state(outline)")).toBe(true);
    el.removeAttribute("variant");
    expect(el.matches(":state(filled)")).toBe(true);
    expect(el.matches(":state(outline)")).toBe(false);
  });

  it("treats an unknown variant as primary", () => {
    expect(
      mount('<swell-test-shadow variant="nope"></swell-test-shadow>').matches(
        ":state(filled)",
      ),
    ).toBe(true);
  });

  it("updates connected elements when the configuration changes", () => {
    const el = mount("<swell-test-shadow></swell-test-shadow>");
    configure({ components: { button: { appearance: "plain" } } });
    expect(el.matches(":state(plain)")).toBe(true);
  });
});

describe("label position state", () => {
  it("follows the configuration", () => {
    const el = mount("<swell-test-field></swell-test-field>");
    expect(el.matches(":state(floating)")).toBe(true);
    configure({ field: { label: { position: "above" } } });
    expect(el.matches(":state(above)")).toBe(true);
    expect(el.matches(":state(floating)")).toBe(false);
  });
});

describe("variants", () => {
  it("draws a variant from its palette in color", () => {
    const el = mount(
      '<swell-test-shadow variant="secondary"></swell-test-shadow>',
    );
    expect(getComputedStyle(el).color).toBe(QUIET);
    configure({ color: { secondary: { accent: "#112233" } } });
    expect(getComputedStyle(el).color).toBe("rgb(17, 34, 51)");
  });

  it("draws a variant under the pointer from its palette's hover, else from its color at rest", () => {
    const el = mount(
      '<swell-test-hover variant="secondary"></swell-test-hover>',
    );
    expect(getComputedStyle(el).color).toBe(QUIET);
    configure({ color: { secondary: { hover: { accent: "#112233" } } } });
    expect(getComputedStyle(el).color).toBe("rgb(17, 34, 51)");
  });

  it("draws a host's variant under the pointer from its hover, else from its colors at rest", () => {
    const promo = {
      background: "#ff5a00",
      foreground: "#ffffff",
      border: "#ff5a00",
      accent: "#aa3300",
    };
    const el = mount('<swell-test-hover variant="promo"></swell-test-hover>');
    configure({ color: { promo } });
    expect(getComputedStyle(el).color).toBe("rgb(170, 51, 0)");
    configure({ color: { promo: { ...promo, hover: { accent: "#112233" } } } });
    expect(getComputedStyle(el).color).toBe("rgb(17, 34, 51)");
  });

  it("draws a host's variant once the configuration defines it", () => {
    const el = mount('<swell-test-shadow variant="promo"></swell-test-shadow>');
    expect(getComputedStyle(el).color).toBe(ACCENT);
    configure({
      color: {
        promo: {
          background: "#ff5a00",
          foreground: "#ffffff",
          border: "#ff5a00",
          accent: "#aa3300",
        },
      },
    });
    expect(getComputedStyle(el).color).toBe("rgb(170, 51, 0)");
    const inner = mount(
      '<swell-test-shadow variant="promo"><swell-test-shadow></swell-test-shadow></swell-test-shadow>',
    ).firstElementChild as Element;
    expect(getComputedStyle(inner).color).toBe(ACCENT);
    configure({});
    expect(getComputedStyle(el).color).toBe(ACCENT);
  });

  it("leaves an element of a component that takes no variants as it is", () => {
    const el = mount(
      '<swell-test-plain variant="secondary"></swell-test-plain>',
    );
    expect(el.shadowRoot?.adoptedStyleSheets).toHaveLength(2);
    expect(el.matches(":state(plain)")).toBe(true);
    expect(
      mount("<swell-test-shadow></swell-test-shadow>").shadowRoot
        ?.adoptedStyleSheets,
    ).toHaveLength(3);
  });
});

describe("attributes stay on their element", () => {
  it("keeps the primary values on a nested element of the same kind", () => {
    const outer = mount(
      '<swell-test-shadow variant="secondary"><swell-test-shadow></swell-test-shadow></swell-test-shadow>',
    );
    const inner = outer.firstElementChild as HTMLElement;
    expect(getComputedStyle(outer).color).toBe(QUIET);
    expect(getComputedStyle(inner).color).toBe(ACCENT);
  });
});

describe("field stylesheet", () => {
  it("is adopted into the shadow root that holds the field, once", () => {
    const host = mount<HTMLElement>("<div></div>");
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML =
      "<swell-test-field></swell-test-field><swell-test-field></swell-test-field>";
    const input = root.querySelector("input") as HTMLInputElement;
    expect(getComputedStyle(input).color).toBe(ACCENT);
    const field = root.adoptedStyleSheets.filter((sheet) =>
      [...sheet.cssRules].some((r) => r.cssText.includes("swell-test-field")),
    );
    expect(field).toHaveLength(1);
  });

  it("renders the field's markup once when it moves", () => {
    const el = mount<HTMLElement>("<swell-test-field></swell-test-field>");
    document.body.append(el);
    expect(el.querySelectorAll("input")).toHaveLength(1);
  });
});

describe("defineElement", () => {
  it("does nothing for a tag that is defined", () => {
    expect(() => defineElement("swell-test-shadow", TestShadow)).not.toThrow();
  });
});
