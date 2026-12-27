import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { configure, getConfig, themeSheet } from "./config.ts";
import "../components/core/index.ts";
import { load, ready } from "../components/core/index.ts";

const RED = "rgb(255, 0, 0)";

function mount<T extends Element>(html: string, into: Node = document.body): T {
  const holder = document.createElement("div");
  holder.className = "mounted";
  holder.innerHTML = html;
  into.appendChild(holder);
  return holder.firstElementChild as T;
}
const inside = (element: Element, selector: string) =>
  element.shadowRoot?.querySelector(selector) as HTMLElement;
const style = (element: Element, pseudo?: string) =>
  getComputedStyle(element, pseudo);

/** So a change of the look shows at once. */
const STILL = {
  motion: { duration: { fast: "0ms", base: "0ms", slow: "0ms" } },
};

/** Configures `css`, and gives what the kit kept of it and what it said. */
function theme(css: string) {
  const warn = vi
    .spyOn(console, "warn")
    .mockClear()
    .mockImplementation(() => {});
  configure({ ...STILL, css });
  return {
    kept: getConfig().css ?? "",
    said: warn.mock.calls.map(([message]) => String(message)).join("\n"),
  };
}

beforeAll(async () => {
  await load([
    "swell-button",
    "swell-input",
    "swell-textarea",
    "swell-select",
    "swell-checkbox",
    "swell-switch",
    "swell-tabs",
    "swell-tab",
    "swell-file",
    "swell-toast",
    "swell-table",
    "swell-card",
  ]);
  await ready();
});

beforeEach(() => configure(STILL));

afterEach(() => {
  configure({});
  for (const each of document.querySelectorAll(".mounted")) each.remove();
  vi.restoreAllMocks();
});

describe("a theme's css", () => {
  it("paints an element, and leaves with its configuration", () => {
    const button = mount("<swell-button>Save</swell-button>");
    const before = style(button).backgroundColor;
    const { said } = theme(
      "swell-button { background: red; border: 3px solid black; box-shadow: 4px 4px 0 black; font-family: Courier }",
    );
    expect(style(button).backgroundColor).toBe(RED);
    expect(style(button).borderTopWidth).toBe("3px");
    expect(style(button).fontFamily).toBe("Courier");
    expect(said).toBe("");
    configure(STILL);
    expect(style(button).backgroundColor).toBe(before);
  });

  it.each([
    ["swell-select::part(frame)", "<swell-select></swell-select>", ".field"],
    ["swell-select::part(list)", "<swell-select></swell-select>", ".list"],
    [
      "swell-tabs::part(tab)",
      '<swell-tabs><swell-tab label="A"></swell-tab></swell-tabs>',
      ".tab",
    ],
    [
      "swell-input::part(frame)",
      "<swell-input></swell-input>",
      '[part="frame"]',
    ],
  ])("paints %s", async (selector, html, target) => {
    const element = mount(html);
    theme(`${selector} { background-color: red }`);
    await expect
      .poll(() => style(inside(element, target)).backgroundColor)
      .toBe(RED);
  });

  it.each([
    ["swell-checkbox::part(box)", "swell-checkbox", ".swell-checkbox-box"],
    ["swell-switch::part(track)", "swell-switch", ".swell-switch-box"],
    ["swell-switch::part(thumb)", "swell-switch", ".swell-switch-box", "after"],
    ["swell-file::part(frame)", "swell-file", ".swell-file-area"],
  ])(
    "paints %s, which is in the page",
    (selector, tag, target, pseudo?: string) => {
      const element = mount(`<${tag} label="A"></${tag}>`);
      theme(`${selector} { background-color: red }`);
      expect(
        style(element.querySelector(target) as Element, pseudo && `::${pseudo}`)
          .backgroundColor,
      ).toBe(RED);
    },
  );

  it("paints the messages of a toast, and the chosen tab by itself", async () => {
    theme(
      "swell-toast::part(message) { background-color: red } swell-tabs::part(chosen) { background-color: red }",
    );
    const toast = mount<HTMLElementTagNameMap["swell-toast"]>(
      "<swell-toast></swell-toast>",
    );
    toast.show("Saved");
    const box = document.querySelector("swell-toast")?.shadowRoot
      ?.firstElementChild as Element;
    const message = (
      box.shadowRoot ?? inside(toast, "div").shadowRoot
    )?.querySelector(".toast") as Element;
    expect(style(message).backgroundColor).toBe(RED);

    const tabs = mount(
      '<swell-tabs><swell-tab label="A"></swell-tab><swell-tab label="B"></swell-tab></swell-tabs>',
    );
    await expect
      .poll(() =>
        [...(tabs.shadowRoot?.querySelectorAll(".tab") ?? [])].map(
          (tab) => style(tab).backgroundColor === RED,
        ),
      )
      .toEqual([true, false]);
  });

  it("reaches the kit's elements inside a shadow root, the kit's own and the host's", () => {
    theme("swell-button, swell-input::part(frame) { background-color: red }");
    const host = mount<HTMLElement>("<div></div>").attachShadow({
      mode: "open",
    });
    const input = mount("<swell-input></swell-input>", host);
    const button = mount("<swell-button>Save</swell-button>", host);
    expect(style(inside(input, '[part="frame"]')).backgroundColor).toBe(RED);
    expect(style(button).backgroundColor).toBe(RED);
    expect(host.adoptedStyleSheets.at(-1)).toBe(themeSheet);
    expect(document.adoptedStyleSheets.at(-1)).toBe(themeSheet);
  });

  it("tells apart variants, appearances, states and widths of the window", () => {
    theme(`
      swell-button:not([variant], [appearance]) { background: red }
      swell-button[variant="secondary"]:hover { background: blue }
      @media (max-width: 1px) { swell-button { background: green } }
    `);
    const [main, second] = [
      mount("<swell-button>A</swell-button>"),
      mount('<swell-button variant="secondary">B</swell-button>'),
    ] as [Element, Element];
    expect(style(main).backgroundColor).toBe(RED);
    expect(style(second).backgroundColor).not.toBe(RED);
    expect(getConfig().css).toMatch(/@media[^]*green/);
  });
});

describe("what stays the kit's", () => {
  /** A theme that says it as strongly as it can. */
  const PAINTED = ["", ":not([size], [type]):not([shape]):not([variant])"]
    .flatMap((looks) => [
      `swell-button${looks}`,
      ...[
        "input::part(frame)",
        "textarea::part(frame)",
        "select::part(frame)",
        "checkbox::part(box)",
        "switch::part(track)",
      ].map((part) => `swell-${part.replace("::", `${looks}::`)}`),
    ])
    .map(
      (selector) =>
        `${selector} { background-color: red; border-color: red; box-shadow: 1px 1px red; color: red }`,
    )
    .join("\n");
  const look = (element: Element) => {
    const { backgroundColor, borderTopColor, boxShadow, color } =
      style(element);
    return { backgroundColor, borderTopColor, boxShadow, color };
  };

  it.each([
    ["a success", "<swell-button success>A</swell-button>", ""],
    [
      "an invalid input",
      "<swell-input invalid></swell-input>",
      '[part="frame"]',
    ],
    ["an invalid select", "<swell-select invalid></swell-select>", ".field"],
  ])("%s", (_, html, target) => {
    const element = mount(html);
    const drawn = target ? inside(element, target) : element;
    const before = look(drawn);
    theme(PAINTED);
    expect(look(drawn)).toEqual(before);
  });

  it.each([
    ["checkbox", "checked"],
    ["switch", "checked"],
    ["checkbox", "invalid"],
  ])("a %s that's %s keeps its color", (name, state) => {
    const element = mount(`<swell-${name} label="A" ${state}></swell-${name}>`);
    const box = element.querySelector(`.swell-${name}-box`) as Element;
    const { backgroundColor, borderTopColor } = look(box);
    theme(PAINTED);
    const after = look(box);
    expect(
      state === "invalid" ? after.borderTopColor : after.backgroundColor,
    ).toBe(state === "invalid" ? borderTopColor : backgroundColor);
  });

  it.each([
    ["input", "input"],
    ["textarea", "textarea"],
    ["select", null],
  ])("the focus of a %s", (name, control) => {
    const element = mount<HTMLElement>(`<swell-${name}></swell-${name}>`);
    const frame = inside(element, '[part="frame"]');
    ((control ? element.querySelector(control) : frame) as HTMLElement).focus();
    const { borderTopColor, boxShadow } = look(frame);
    expect(boxShadow).not.toBe("none");
    theme(PAINTED);
    expect(look(frame)).toMatchObject({ borderTopColor, boxShadow });
  });

  it("the fill of a disabled select", () => {
    const frame = inside(
      mount("<swell-select disabled></swell-select>"),
      '[part="frame"]',
    );
    const { backgroundImage } = style(frame);
    theme(
      "swell-select:hover::part(frame), swell-select::part(frame) { background: red }",
    );
    expect(style(frame).backgroundImage).toBe(backgroundImage);
  });
});

describe("what a theme's css can't do", () => {
  it.each([
    ["another element", "main { color: red }"],
    ["an id", "swell-button#delete { color: red }"],
    ["a class", "swell-button.delete { color: red }"],
    ["what's typed", 'swell-input[value^="a"] { color: red }'],
    ["what's named", 'swell-button[aria-label="Delete"] { color: red }'],
    ["what's inside", "swell-card:has(swell-input) { color: red }"],
    ["one of several", "swell-button:nth-child(2) { color: red }"],
    ["one inside another", "swell-card swell-button { color: red }"],
    ["the state of an error", "swell-input[invalid] { color: red }"],
    ["a list with another name in it", "swell-button, main { color: red }"],
    ["a font of its own", "@font-face { font-family: x; src: url(x.woff) }"],
    ["a layer", "@layer x { swell-button { color: red } }"],
    [
      "a support rule",
      "@supports (color: red) { swell-button { color: red } }",
    ],
  ])("names %s", (_, css) => {
    const { kept, said } = theme(css);
    expect(kept).toBe("");
    expect(said).toContain("leaves out");
  });

  it.each([
    "display: none",
    "position: fixed",
    "opacity: 0",
    "content: 'x'",
    "transform: scale(9)",
    "outline: none",
    "width: 900px",
    "font-size: 0",
    "cursor: url(x.png), auto",
    "mask: url(x.png)",
    "--swell-color-accent: red",
    "color: red !important",
  ])("sets %s", (declaration) => {
    const { kept, said } = theme(
      `swell-button { ${declaration}; text-transform: uppercase }`,
    );
    expect(kept).toMatch(/^swell-button \{ text-transform: uppercase; ?\}$/);
    expect(said).toContain("swell-button");
  });

  it.each([
    'background: url("x.png")',
    "background-image: URL(x.png)",
    'background: image-set("x.png" 1x)',
    'background: -webkit-image-set(url("x.png") 1x)',
    'background: var(--none, image-set("x.png" 1x))',
    "background: var(--none, url(x.png))",
    'background: u\\72l("x.png")',
    'background: image-\\73 et("x.png" 1x)',
    'background: var(--none, u\\72l("x.png"))',
    "border-image: url(x.png) 1",
    'background: cross-fade(url("x.png"), red)',
    'background: linear-gradient(red, blue), url("x.png")',
    'background: element(#card), src("x.png")',
  ])("loads an address: %s", (declaration) => {
    expect(theme(`swell-card { ${declaration} }`).kept).not.toMatch(
      /x\.png|\\/,
    );
  });

  it("joins a text that's cut into a rule of its own", () => {
    const { kept } = theme(`
      swell-button { quotes: "x; color: red } main:has(swell-input) { display: none } .a { x: " "y"; color: blue }
      swell-card { font-family: "} main { display: none } swell-card {"; color: blue }
      swell-card { background: var(--x, "} main { display: none } a {") }
      swell-button { color: red; main & { display: none } @media print { color: blue } }
    `);
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(kept);
    for (const rule of sheet.cssRules as unknown as CSSStyleRule[]) {
      expect(rule.selectorText).toMatch(/^swell-(button|card)$/);
      expect(rule.style.display).toBe("");
      expect(rule.cssRules).toHaveLength(0);
    }
    expect(style(document.body).display).toBe("block");
  });

  it("throws with a namespace, which can't be deleted before the rules after it", () => {
    const { kept, said } = theme(
      '@namespace x url("x.png"); swell-button { color: red }',
    );
    expect(kept).toBe("");
    expect(said).toContain("@namespace");
  });

  it("stays open at the end of the text", () => {
    for (const css of [
      "swell-card { background: var(--x, (",
      'swell-card { font-family: "a',
      "swell-card { color: red; background: var(--x, [",
    ]) {
      theme(`${css}`);
      configure({ css: `${getConfig().css}\nswell-button { color: red }` });
      expect(themeSheet?.cssRules.length).toBeLessThanOrEqual(2);
    }
  });
});

describe("the configuration", () => {
  it("gives back the css it applied, which applies the same again", () => {
    const { kept } = theme(
      "swell-button { color: red; display: none } main { color: red } swell-tabs::part(tab chosen) { color: blue }",
    );
    expect(kept).not.toMatch(/main|display/);
    expect(theme(kept)).toEqual({ kept, said: "" });
  });

  it("takes css for the page only, and a text only", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    configure({ css: "swell-button { color: red }" }, "summary");
    expect(warn).toHaveBeenLastCalledWith(
      expect.stringContaining('area "summary" skips it'),
    );
    configure({ css: 5 } as never);
    expect(warn).toHaveBeenLastCalledWith("Swell UI: css takes a text");
    expect(getConfig()).not.toHaveProperty("css");
    configure(undefined, "summary");
  });

  it("takes no address for a color", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    configure({
      color: {
        background: "url(x.png)",
        accent: { light: "red", dark: 'image-set("x.png" 1x)' },
        foreground: "color-mix(in oklab, red 20%, var(--brand))",
        border: "linear-gradient(red, blue)",
      },
    });
    expect(warn).toHaveBeenCalledTimes(2);
    expect(Object.keys(getConfig().color ?? {})).toEqual([
      "foreground",
      "border",
    ]);
  });
});
