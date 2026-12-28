import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { userEvent } from "vitest/browser";
import { configure, getConfig, setTheme, themeSheet } from "./config.ts";
import "../components/core/index.ts";
import { load, ready } from "../components/core/index.ts";
import { ELEMENTS } from "../components/elements.ts";
import { TAGS } from "./theme-css.ts";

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

  it("paints the messages of a toast while a dialog holds them", async () => {
    await load(["swell-dialog"]);
    await ready();
    theme("swell-toast::part(message) { background-color: red }");
    const toast = mount<HTMLElementTagNameMap["swell-toast"]>(
      "<swell-toast></swell-toast>",
    );
    const dialog = mount<HTMLElementTagNameMap["swell-dialog"]>(
      '<swell-dialog heading="A">B</swell-dialog>',
    );
    toast.show("Saved");
    dialog.open = true;
    const message = () =>
      dialog.shadowRoot
        ?.querySelector(".swell-toast-box")
        ?.shadowRoot?.querySelector(".toast");
    await expect.poll(message).toBeTruthy();
    expect(style(message() as Element).backgroundColor).toBe(RED);
    dialog.open = false;
  });

  it.each(["", "checked"])(
    "keeps the thumb of a switch in a track with a thick border: %s",
    (state) => {
      theme("swell-switch::part(track) { border: 3px solid black }");
      const box = mount(
        `<swell-switch label="A" ${state}></swell-switch>`,
      ).querySelector(".swell-switch-box") as HTMLElement;
      const thumb = style(box, "::after");
      const [size, height] = [thumb.width, thumb.height].map(parseFloat);
      expect(size).toBe(box.clientHeight - 4);
      expect(height).toBe(size);
      expect(thumb.translate).toBe(state ? "-100%" : "none");
      expect(parseFloat(thumb.insetInlineStart)).toBe(
        state ? box.clientWidth - 2 : 2,
      );
    },
  );

  it("paints a menu item under the pointer", async () => {
    await load(["swell-menu-item"]);
    await ready();
    const item = mount("<swell-menu-item>A</swell-menu-item>");
    theme("swell-menu-item:hover { background: red }");
    await userEvent.hover(item);
    expect(style(item).backgroundColor).toBe(RED);
    expect(style(inside(item, "a")).backgroundColor).toBe("rgba(0, 0, 0, 0)");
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
      "a destructive action",
      '<swell-button variant="destructive">A</swell-button>',
      "",
    ],
  ])("%s", (_, html, target) => {
    const element = mount(html);
    const drawn = target ? inside(element, target) : element;
    const before = look(drawn);
    theme(PAINTED);
    expect(look(drawn)).toEqual(before);
  });

  it.each([
    ["input", '[part="frame"]'],
    ["textarea", '[part="frame"]'],
    ["select", ".field"],
  ])(
    "the line and the ring of an invalid %s, whose text stays on its own ground",
    (name, target) => {
      const element = mount(`<swell-${name} invalid></swell-${name}>`);
      const frame = inside(element, target);
      const { borderTopColor, boxShadow } = look(frame);
      theme(PAINTED);
      expect(look(frame)).toEqual({
        backgroundColor: RED,
        color: RED,
        borderTopColor,
        boxShadow,
      });
    },
  );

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

  it("the shape of a theme goes through an error, without its colors", () => {
    const input = mount("<swell-input invalid></swell-input>");
    const frame = inside(input, '[part="frame"]');
    const { borderTopColor } = look(frame);
    theme(
      "swell-input::part(frame) { border: 3px solid red; border-radius: 0; background: red }",
    );
    expect(style(frame).borderTopWidth).toBe("3px");
    expect(style(frame).borderTopLeftRadius).toBe("0px");
    expect(look(frame).borderTopColor).toBe(borderTopColor);
  });

  it("an error keeps its line under a theme without one", () => {
    const frame = inside(
      mount("<swell-input invalid></swell-input>"),
      '[part="frame"]',
    );
    theme("swell-input::part(frame) { border: none }");
    expect(style(frame).borderTopStyle).toBe("solid");
    expect(style(frame).borderTopWidth).toBe("1px");
  });

  it.each([
    ["swell-status", 'type="danger"', '[part="message"]'],
    ["swell-badge", 'type="success"', ""],
    ["swell-menu-item", 'variant="destructive"', ""],
  ])("the colors of a %s with %s", async (tag, attribute, target) => {
    await load([tag]);
    await ready();
    const element = mount(`<${tag} ${attribute}>Failed</${tag}>`);
    const drawn = target ? inside(element, target) : element;
    const before = look(drawn);
    theme(
      `${tag}, ${tag}[${attribute}], ${tag}::part(message), ${tag}[${attribute}]::part(message) { background: red; color: red; border-color: red; box-shadow: 0 0 0 9px red }`,
    );
    expect(look(drawn)).toEqual(before);
  });

  it("a state through a rule with a selector of a thumb in it", () => {
    const button = mount("<swell-button success>A</swell-button>");
    const before = look(button);
    theme(
      "swell-button, swell-switch::part(thumb):hover, swell-switch::part(thumb):focus { background: red; border-color: red; box-shadow: none }",
    );
    expect(look(button)).toEqual(before);
  });

  it("the focus of a button beside a shadow in its color", async () => {
    const button = mount<HTMLElement>("<swell-button>A</swell-button>");
    theme(
      "swell-button { box-shadow: 0 0 0 7px var(--swell-focus-color); border-width: 3px }",
    );
    expect(style(button).boxShadow).toContain("7px");
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(button);
    expect(style(button).boxShadow).not.toContain("7px");
    expect(style(button).borderTopWidth).toBe("3px");
  });

  it("where a file lands", () => {
    const box = mount('<swell-file label="A"></swell-file>').querySelector(
      ".swell-file-area",
    ) as Element;
    theme("swell-file::part(frame) { border: 3px solid red }");
    expect(look(box).borderTopColor).toBe(RED);
    box.closest(".swell-file-box")?.classList.add("swell-file-over");
    expect(look(box).borderTopColor).not.toBe(RED);
  });

  it("everything, for a page without a theme's css", () => {
    expect(themeSheet?.cssRules).toHaveLength(0);
  });
});

describe("what an element says", () => {
  const RING = "{ border: 3px solid red; box-shadow: 0 0 0 4px red }";
  const drawn = (element: Element) => {
    const { borderTopColor, boxShadow } = style(element);
    return { borderTopColor, boxShadow };
  };

  it.each<[string, string, (element: Element) => Element, string?]>([
    [
      "swell-checkbox::part(box)",
      '<swell-checkbox label="A"></swell-checkbox>',
      (el) => el.querySelector(".swell-checkbox-box") as Element,
    ],
    [
      "swell-switch::part(track)",
      '<swell-switch label="A"></swell-switch>',
      (el) => el.querySelector(".swell-switch-box") as Element,
    ],
    [
      "swell-link::part(link)",
      '<swell-link href="#a">A</swell-link>',
      (el) => inside(el, '[part~="link"]'),
    ],
    ["swell-button", '<swell-button href="#a">A</swell-button>', (el) => el],
    ["swell-button", "<swell-button>A</swell-button>", (el) => el],
  ])("shows the focus of %s from the keyboard: %s", async (name, html, of) => {
    await load(["swell-link"]);
    await ready();
    const element = mount<HTMLElement>(html);
    const other = mount<HTMLElement>("<button>B</button>");
    await userEvent.keyboard("{Tab}");
    // WebKit passes over links.
    if (!element.matches(":focus-within")) element.focus();
    const before = drawn(of(element));
    theme(`${name} ${RING}`);
    expect(drawn(of(element))).toEqual(before);
    other.focus();
    expect(drawn(of(element))).not.toEqual(before);
  });

  it("keeps the look of a quantity that's pressed with the mouse", async () => {
    await load(["swell-quantity"]);
    await ready();
    const element = mount<HTMLElement>(
      '<swell-quantity label="A" value="2"></swell-quantity>',
    );
    theme("swell-quantity { border: 3px solid red }");
    await userEvent.click(inside(element, '[data-step="1"]'));
    expect(style(element).borderTopColor).toBe(RED);
  });

  it("leaves a chosen box its check, and an open one without", () => {
    const { kept } = theme(`
      swell-checkbox::part(box) { border: 12px solid red; background: linear-gradient(red, blue) }
      swell-switch::part(thumb) { box-shadow: 15px 0 0 white; background-color: red }
    `);
    expect(kept).not.toMatch(/12px|gradient|box-shadow/);
    expect(kept).toMatch(/background-color: red/);
  });

  it("leaves a message of a toast with a type its colors", async () => {
    const toast = mount<HTMLElement & { show: (...a: unknown[]) => void }>(
      "<swell-toast></swell-toast>",
    );
    theme("swell-toast::part(message) { background: red; border-radius: 1px }");
    toast.show("Failed", { type: "danger" });
    toast.show("Copied");
    const all = [
      ...((
        toast.shadowRoot?.querySelector(".swell-toast-box") as HTMLElement
      ).shadowRoot?.querySelectorAll('[part~="message"]') ?? []),
    ].map((message) => style(message));
    expect(all.map((each) => each.backgroundColor === RED)).toEqual([
      false,
      true,
    ]);
    expect(all.map((each) => each.borderTopLeftRadius)).toEqual(["1px", "1px"]);
    await Promise.resolve();
  });

  it("moves nothing by a line that isn't there, and shows an error in its place", () => {
    const [fine, wrong] = ["", " invalid"].map((state) =>
      inside(mount(`<swell-input${state}></swell-input>`), '[part="frame"]'),
    ) as [HTMLElement, HTMLElement];
    theme(
      "swell-input::part(frame) { border: none; border-bottom: 3px solid red }",
    );
    expect(style(fine).borderTopColor).toBe("rgba(0, 0, 0, 0)");
    expect(style(fine).borderBottomColor).toBe(RED);
    expect(style(wrong).borderTopColor).not.toBe("rgba(0, 0, 0, 0)");
    expect(wrong.getBoundingClientRect().height).toBe(
      fine.getBoundingClientRect().height,
    );
  });

  it.each([
    [
      "swell-radio-option",
      ":state(checked)",
      '<swell-radio appearance="segmented" value="a"><swell-radio-option value="a">A</swell-radio-option><swell-radio-option value="b">B</swell-radio-option></swell-radio>',
      (el: Element) => [...el.children] as Element[],
    ],
    [
      "swell-tabs::part(tab",
      " chosen",
      '<swell-tabs appearance="segmented" value="a"><swell-tab label="A" value="a"></swell-tab><swell-tab label="B" value="b"></swell-tab></swell-tabs>',
      (el: Element) => [...(el.shadowRoot?.querySelectorAll(".tab") ?? [])],
    ],
  ])(
    "never shows another segment as the chosen one: %s",
    async (name, chosen, html, of) => {
      await load(["swell-radio", "swell-radio-option"]);
      await ready();
      const end = name.includes("(") ? ")" : "";
      theme(
        `${name}${end} { background-color: red; border: 2px solid red; box-shadow: 1px 1px red } ${name}${chosen}${end} { background-color: red }`,
      );
      const element = mount(html);
      await expect
        .poll(() => of(element).map((each) => style(each).backgroundColor))
        .toEqual([RED, "rgba(0, 0, 0, 0)"]);
      const { borderTopColor, boxShadow } = style(of(element)[1] as Element);
      expect([borderTopColor, boxShadow]).toEqual(["rgba(0, 0, 0, 0)", "none"]);
    },
  );

  it("shows the focus of a radio option, a row and a card beside a line in its color", async () => {
    await load(["swell-radio", "swell-radio-option", "swell-board"]);
    await ready();
    theme(
      `swell-radio-option ${RING} swell-table::part(cell) ${RING} swell-board::part(card) ${RING}`,
    );
    const radio = mount(
      '<swell-radio appearance="button" value="a"><swell-radio-option value="a">A</swell-radio-option></swell-radio>',
    );
    const option = radio.firstElementChild as HTMLElement;
    await expect.poll(() => style(option).boxShadow).not.toBe("none");
    const table = mount<HTMLElementTagNameMap["swell-table"]>(
      '<swell-table openable label="A"></swell-table>',
    );
    table.columns = [{ id: "a" }];
    table.rows = [{ id: "1", a: "One" }];
    const cell = () => inside(table, "tbody [part~='cell']");
    await expect.poll(cell).toBeTruthy();
    const board = mount<HTMLElementTagNameMap["swell-board"]>(
      '<swell-board openable label="A"></swell-board>',
    );
    board.columns = [{ id: "a", label: "A" }];
    board.items = [{ id: "1", column: "a", label: "One" }];
    const card = () => inside(board, ".card");
    await expect.poll(card).toBeTruthy();
    for (const [drawn_, focus] of [
      [() => option, () => inside(option, ".radio")],
      [cell, () => inside(table, "tbody .open")],
      [card, () => inside(board, ".open")],
    ] as const) {
      expect(style(drawn_()).boxShadow).not.toBe("none");
      for (let i = 0; i < 5 && !focus().matches(":focus-visible"); i++)
        await userEvent.keyboard("{Tab}");
      expect(focus().matches(":focus-visible")).toBe(true);
      expect(style(drawn_()).boxShadow, drawn_().localName).toBe("none");
    }
  });

  it("draws the open list of a select, whose field has the focus", async () => {
    theme("swell-select::part(list) { border: 3px solid red }");
    const select = mount<HTMLElement>(
      '<swell-select label="A"><swell-select-option value="a">A</swell-select-option></swell-select>',
    );
    await userEvent.click(select);
    expect(style(inside(select, ".list")).borderTopColor).toBe(RED);
    await userEvent.keyboard("{Escape}");
  });

  it("reports the paint that no state of it takes", () => {
    const { kept, said } = theme(`
      swell-badge[type="success"] { background: red; border-radius: 0 }
      swell-button:focus-visible { box-shadow: 0 0 0 4px red }
    `);
    expect(kept).not.toMatch(/red/);
    expect(kept).toMatch(/radius/);
    expect(said).toContain("which stays the kit's");
    expect(said).toContain("box-shadow, which stays");
  });

  it("leaves forced colors to the person", () => {
    expect(themeSheet?.media.mediaText).toBe("(forced-colors: none)");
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
    "font-size-adjust: 0",
    "text-decoration-thickness: 40px",
    "text-decoration: underline 40px var(--swell-color-danger)",
    "border-image: linear-gradient(#fff, #fff) 1",
    "border-width: 400px",
    "border-left-width: calc(1px * 400)",
    "border-width: var(--none, 400px)",
    "border-width: 30em",
    "border-top-width: var(--swell-dialog-width)",
    "box-shadow: 0 0 0 2000px white",
    "box-shadow: 0 0 0 2e3px white",
    "box-shadow: 0 0 0 var(--none, 2000px) white",
    "box-shadow: 0 0 1px red, 0 0 1px red, 0 0 1px red, 0 0 1px red, 0 0 1px red, 0 0 1px red, 0 0 1px red",
    "box-shadow: 0 0 0 round(up, 1px, 64px * 100) red",
    "box-shadow: 0 0 0 var(--swell-overlay-height) red",
    "box-shadow: 0 0 0 var(--swell-overlay-height)",
    "box-shadow: 0 0 0 0 var(--swell-font-family)",
    "box-shadow: 0 0 0 0 var(--mine)",
    "box-shadow: 0 0 0 40px white",
    "box-shadow: 0 -48px white",
    "box-shadow: 0 -64px 0 64px white",
    "text-shadow: 9px 0 red",
    "text-shadow: 1px 0 red, 2px 0 red, 3px 0 red",
    `background-image: ${Array(9).fill("linear-gradient(red, blue)").join(", ")}`,
    `background-image: linear-gradient(${Array(300).fill("red").join(", ")})`,
    "border-style: var(--none, none)",
    "border-width: calc(0px)",
    "letter-spacing: -30px",
    "letter-spacing: -4px",
    "letter-spacing: -100%",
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
    // A quote in a comment hides what stands before the next one.
    `background-image: var(--none, /*"*/ url(x.png) /*"*/)`,
    `background-image: var(--none) /*'*/, url(x.png) /*'*/`,
    `background: var(--none) /*"*/ image-set("x.png" 1x) /*"*/`,
    'background: element(#card), src("x.png")',
  ])("loads an address: %s", (declaration) => {
    expect(theme(`swell-card { ${declaration} }`).kept).not.toMatch(
      /x\.png|\\/,
    );
  });

  it.each(["transparent", "var(--swell-color-accent)"])(
    "thickens a border without end, in one line with the rest of it: %s",
    (color) => {
      const { kept, said } = theme(
        `swell-card { border: 400px solid ${color} }`,
      );
      expect(kept).toContain("solid");
      expect(kept).not.toContain("400px");
      expect(said).toContain("border-width of swell-card");
    },
  );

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

  it("moves a press, with a border over what's beside it", async () => {
    const pressed = vi.fn();
    const page = mount<HTMLElement>(
      '<div style="padding: 40px"><button type="button">Keep</button><swell-chip removable>A</swell-chip></div>',
    );
    await load(["swell-chip"]);
    await ready();
    theme(
      "swell-chip::part(remove) { border: solid transparent; border-width: 400px 0 0 400px; background-clip: padding-box } swell-toast::part(message) { border: solid transparent; border-width: 2000px 2000px 0 }",
    );
    const keep = page.querySelector("button") as HTMLElement;
    keep.addEventListener("click", pressed);
    const { x, y, width, height } = keep.getBoundingClientRect();
    expect(document.elementFromPoint(x + width / 2, y + height / 2)).toBe(keep);
  });

  it.each([
    ["too long", `swell-button { color: red } /*${"a".repeat(70_000)}*/`],
    [
      "too long once read",
      "swell-button{color:red}".repeat(2800) + "swell-card{color:red}",
    ],
  ])("stops the page: %s", (_, css) => {
    const { kept, said } = theme(css);
    expect(kept).toBe("");
    expect(said).toContain("up to 65536 characters");
  });

  it("says how long a short one reads", () => {
    const { said } = theme("swell-card{border:1px solid var(--a)}".repeat(600));
    expect(said).toMatch(/the browser reads \d{5,}/);
  });

  it("stops the page: nested without end", () => {
    const { kept, said } = theme(
      `${"@media all{".repeat(5000)} swell-button { color: red }`,
    );
    expect(kept).toBe("");
    expect(said).toContain("brackets up to 10 deep");
  });

  it.each([
    ["rules", "a{".repeat(8000)],
    ["scopes", "@scope{".repeat(8000)],
    ["selectors", ":is(".repeat(15_000)],
    ["steps", `swell-a${" a".repeat(32_000)}{color:red}`],
    ["steps with lists", `swell-a${" :is(a,b)".repeat(7000)}{color:red}`],
    ["steps before others", `swell-a${" a".repeat(32_000)},b,c{color:red}`],
    ["steps in a rule", `@media all{swell-a${" a".repeat(32_000)}{color:red}}`],
    ["one without steps", `swell-a${"[size]".repeat(8300)}{color:red}`],
    ["steps with a block", `swell-a${" :is({})".repeat(8000)}{color:red}`],
    [
      "conditions",
      `@media ${"(".repeat(8000)}hover${")".repeat(8000)}{swell-a{color:red}}`,
    ],
    ["colors in colors", `swell-a{color:${"color-mix(in srgb,".repeat(45)}`],
    ["a declaration", `swell-a{color:${"a ".repeat(2000)};}swell-b{color:red}`],
    ["one that's left open", `swell-a{color:${"a, ".repeat(2000)}`],
    [
      "names of areas",
      `swell-a{grid-template-areas:${Array.from({ length: 30 }, (_, i) => `"${"abcdefghi ".repeat(9)}${String(i)}"`).join(" ")}}`,
    ],
    ["a comment that closes them", "a{/*}*/".repeat(8000)],
    ["a string that closes them", `a{b:"}";`.repeat(8000)],
    ["a string that's cut", `a{b:"}\n`.repeat(8000)],
    ["an address that closes them", "a{b:url(});".repeat(5000)],
    ["a quote in an address", `url(a")${"a{".repeat(8000)}`],
    ["an escape that closes them", "a{\\}".repeat(8000)],
    ["an escaped quote", `\\"${"a{".repeat(8000)}"`],
    ["an address spelled with an escape", `u\\72l(a")${"a{".repeat(8000)}`],
    ["a wide space in an address", `a{b:url(\u00a0")}${"a{".repeat(8000)}"`],
    ["a tab from above", `a{b:url(\u000b")}${"a{".repeat(8000)}"`],
  ])("ends the page in the browser's own parser: %s", (_, css) => {
    expect(theme(css).kept).toBe("");
  });

  it.each([
    ["everything at once", "swell-a{all:unset}".repeat(3638)],
    [
      "everything at once, in a rule of the window",
      `@media all{${"swell-a{all:unset}".repeat(3600)}}`,
    ],
    [
      "each shorthand",
      "swell-a{font:1px a;border:0;background:0}".repeat(1500),
    ],
  ])("holds the page: %s", (_, css) => {
    const start = performance.now();
    theme(css);
    expect(performance.now() - start).toBeLessThan(4000);
  });

  it("keeps a number at random from the browser, and the data of an address", () => {
    const { kept } = theme(
      `a{width:min(random(1px,2px))} swell-card{width:ABS(Random(1px,2px));background:url("data:,${"a".repeat(9000)}")} swell-button{color:red}`,
    );
    expect(kept).toMatch(/^swell-button \{ color: red; ?\}$/);
  });

  it("turns a quote that's left open into rules of its own", () => {
    const page = mount<HTMLElement>(
      "<div><swell-card><p>A</p></swell-card><p>Declined</p></div>",
    );
    for (const hidden of [
      "~*{display:none!important}*{visibility:hidden!important}",
      "~p{position:fixed;inset:0;opacity:0}",
    ])
      for (const css of [
        `swell-card{border-top:solid rgb(var(--x)";border-top:solid rgb(var(--x)';${hidden}');border-block-start-color:red;font-family:var(--a),'");border-block-start-color:red;font-family:var(--a),"`,
        `swell-card { border-top: 3px solid rgb(var(--x)";border-top:3px solid rgb(var(--x)';${hidden}');border-block-start-color:red;font-family:var(--a),'abc"); border-block-start-color: red; font-family: var(--a), "abc`,
      ]) {
        theme(css);
        for (const text of page.querySelectorAll("p")) {
          const { display, visibility, position } = style(text);
          expect([display, visibility, position]).toEqual([
            "block",
            "visible",
            "static",
          ]);
        }
        for (const rule of themeSheet?.cssRules ?? [])
          expect((rule as CSSStyleRule).cssRules).toHaveLength(0);
      }
  });

  it("grows a button under a press, or takes its corners away", () => {
    const { kept, said } = theme(
      "swell-button:active, swell-button:hover { border: 4px solid red; letter-spacing: 2px; font-weight: 900; border-radius: 0; background: red }",
    );
    expect(kept).not.toMatch(/width|solid|spacing|weight|radius/);
    expect(kept).toMatch(/background: red/);
    expect(said).toContain("letter-spacing, which would move it");
    // In a list, the other selectors keep it.
    const button = mount("<swell-button>A</swell-button>");
    theme("swell-button, swell-button:hover { border: 3px solid red }");
    expect(style(button).borderTopWidth).toBe("3px");
  });

  it.each([
    "env(x, 900px)",
    "VAR(--swell-radius-full)",
    "calc(var(--swell-field-ring-width) * 300)",
    "rgb(0 0 0)var(--swell-font-size)",
    "ENV(x, 900px red)",
    "var(--swell-font-family)",
  ])("hides a length in a color: %s", (value) => {
    const { kept } = theme(`
      swell-button { box-shadow: 0 0 0 ${value}; text-shadow: 0 0 ${value}; text-transform: uppercase }
      swell-button { text-decoration: underline ${value} red; text-transform: uppercase }
    `);
    expect(kept).not.toMatch(/shadow|decoration/);
    expect(kept).toContain("uppercase");
  });

  it("fills an element with a tile that has lost its size", () => {
    const card = mount("<swell-card>A</swell-card>");
    const before = style(card).backgroundColor;
    for (const css of [
      "background: linear-gradient(#111, #111) 0 100% / 8px 1px repeat-x",
      "background: linear-gradient(#111, #111) 0 100% / 8px var(--swell-border-width) repeat-x",
      "background: linear-gradient(#111, #111); background-size: 1px 9px",
      "background: linear-gradient(#111, #111) right 4px top 2px",
    ]) {
      const { kept, said } = theme(`swell-card { ${css} }`);
      expect(kept, css).toBe("");
      expect(said).toContain("leaves out background");
      expect(style(card).backgroundImage).toBe("none");
      expect(style(card).backgroundColor).toBe(before);
    }
  });

  it("holds a property that a browser prints but doesn't list", () => {
    for (const value of ["var(--n, 1)", "var(--n)", "var(--n) (", "2"]) {
      const { kept, said } = theme(
        `swell-text { -webkit-line-clamp: ${value}; color: red }`,
      );
      expect(kept).not.toContain("clamp");
      if (value === "var(--n, 1)") {
        expect(kept).toContain("color: red");
        expect(said).toMatch(/leaves out .*line-clamp/);
      }
    }
  });

  it("strikes out or smears what an element holds", () => {
    const { kept, said } = theme(`
      swell-card { text-decoration: line-through; text-shadow: 3px 0 red }
      swell-button { text-decoration: underline line-through; text-shadow: 1px 1px red }
    `);
    expect(kept).not.toContain("through");
    expect(kept.split("text-shadow")).toHaveLength(2);
    expect(said).toContain("text-shadow of swell-card");
  });

  it("covers what stands around an element with its shadow", async () => {
    await load(Object.keys(ELEMENTS));
    await ready();
    const lifted = Object.keys(ELEMENTS).filter(
      (tag) => style(mount(`<${tag}></${tag}>`)).position !== "static",
    );
    expect(lifted).toContain("swell-disclosure");
    // What lies over the page as it's positioned, fades or is under the pointer.
    for (const name of [
      ...lifted,
      "swell-button",
      "swell-input",
      "swell-tab",
      "swell-radio-option:state(checked)",
      "swell-select::part(frame)",
      "swell-tabs::part(tab)",
      "swell-table::part(cell)",
    ])
      for (const shadow of [
        "0 64px 0 32px",
        "0 32px 0 32px",
        "0 16px 0 0",
        "0 24px 48px",
        "32px 0 0",
        "-16px 0 0",
        "0 -16px 0",
        "0 8px 24px red, 0 8px 24px",
      ])
        expect(
          theme(`${name} { box-shadow: ${shadow} red }`).kept,
          `${name} ${shadow}`,
        ).toBe("");
    for (const shadow of ["8px 0 0", "0 0 0 6px", "0 8px 20px"])
      expect(theme(`swell-badge { box-shadow: ${shadow} red }`).kept).toBe("");
  });

  it.each([
    ["swell-button, swell-thumbnail", "6px 6px 0 #111, 0 0 0 2px red"],
    [
      "swell-button",
      "0 8px 24px rgb(0 0 0 / 40%), 0 1px 2px red, inset 0 1px 0 #fff",
    ],
    ["swell-button, swell-card", "-6px -6px 12px #fff, 6px 6px 12px #bbb"],
    ["swell-button", "inset 2px 2px 0 #fff, inset -2px -2px 0 #888"],
    ["swell-badge", "2px 2px 0 #111, 0 1px 4px red"],
    ["swell-card, swell-dialog::part(dialog)", "0 20px 40px -10px red"],
    ["swell-menu::part(panel)", "0 24px 48px red, 0 0 0 1px red"],
    ["swell-stats", "0 20px 60px rgb(0 0 0 / 30%)"],
    ["swell-status::part(message)", "8px 8px 0 #111"],
    ["swell-toast::part(message)", "0 20px 25px -5px red, 0 8px 10px -6px red"],
  ])("but leaves %s a shadow: %s", (names, shadow) => {
    expect(theme(`${names} { box-shadow: ${shadow} }`).said).toBe("");
  });

  it("but takes the type of a theme", () => {
    const { said } = theme(`
      swell-text[type="eyebrow"] { text-transform: uppercase; letter-spacing: .16em }
      swell-badge { font-variant-caps: small-caps; letter-spacing: 0.04em; font-family: "Courier New", ui-monospace, monospace }
      swell-button { font: italic 700 14px/1 Georgia, serif; font-weight: var(--swell-font-strong-weight); text-decoration: underline dotted red }
      swell-switch::part(thumb) { border: 2px outset #ccc; border-radius: 0 }
      swell-stat, swell-link { text-shadow: 0 0 10px #00e5ff }
      swell-link { border-bottom: 2px solid red }
      swell-button { letter-spacing: .14em }
      swell-radio-option:state(checked), swell-input:state(outline) { border-width: 2px }
    `);
    expect(said).toMatch(
      /leaves out font-size of swell-button; line-height of swell-button$/,
    );
  });

  it("takes the kit's ground away with a picture that's left out", () => {
    const button = mount("<swell-button>A</swell-button>");
    const before = style(button).backgroundColor;
    expect(theme("swell-button { background: url(x.png) }").kept).toBe("");
    expect(style(button).backgroundColor).toBe(before);
    theme("swell-button { background: red url(x.png) }");
    expect(style(button).backgroundColor).toBe(RED);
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

describe("what a theme's css can't say in the kit's name", () => {
  it.each([
    // The other answer, on what holds the box or in its lines.
    "swell-switch { background: radial-gradient(circle at 29px 14px, #fff 8px, #0000 9px) }",
    "swell-checkbox { background-image: linear-gradient(red, blue) }",
    "swell-radio-option { background: radial-gradient(circle at 10px 12px, #fff 3px, var(--swell-color-accent) 3px) }",
    "swell-select-option { background: linear-gradient(red, blue) }",
    "swell-switch { box-shadow: 2px 2px 0 red }",
    "swell-switch::part(thumb) { border-left: 4px solid red }",
    "swell-switch::part(track) { border-right: 4px solid #fff }",
    "swell-switch::part(track) { border-color: red #fff red red }",
    "swell-checkbox::part(box) { border-style: double }",
    "swell-tabs { background: linear-gradient(90deg, #fff, #eee) }",
    // A line through a price, or through what's typed.
    "swell-text { background: linear-gradient(#0000 47%, red 47% 54%, #0000 54%) }",
    "swell-table::part(cell) { background-image: linear-gradient(#0000 47%, red 47% 54%, #0000 54%) }",
    "swell-input::part(frame) { background: linear-gradient(#0000 47%, var(--swell-color-foreground) 47%) }",
    "swell-text { box-shadow: inset 0 9px 0 #fff, inset 0 11px 0 red }",
    // Words that can't be read.
    "swell-status::part(message) { font-family: Webdings }",
    'swell-text { font-family: "Nope", "Bodoni Ornaments" }',
    "swell-text { font-family: Wingdings, sans-serif }",
    "swell-text { font-style: oblique 89deg }",
    'swell-text { font-feature-settings: "numr" }',
    'swell-text { font-variation-settings: "wght" 1 }',
    "swell-text { font-variant-position: sub }",
    "swell-text { font-weight: 1 }",
    "swell-tabs { text-shadow: 1px 0 red }",
    "swell-text { text-shadow: 3px 0 red }",
    "swell-text { text-shadow: 1px 0 red, -1px 0 red }",
    "swell-badge { border-width: 12px }",
    "swell-input::part(frame) { border-top-width: 12px }",
    "swell-link { border-width: 4px }",
    // The line above a link.
    "swell-link, swell-link::part(link) { border-top-width: 1px; border-block-start-style: solid; border-left-style: solid }",
    "swell-link::part(link) { box-shadow: 0 0 0 4px #fff }",
    // What moves as the pointer goes down.
    "swell-select:state(open) { border-width: 4px }",
    "swell-menu:state(closing) { border-radius: 4px }",
    // Corners that cut a word or a button off.
    "swell-dialog::part(dialog) { border-radius: 50% }",
    "swell-dialog::part(dialog) { border-radius: 200px }",
    "swell-table { border-radius: 999px }",
    "swell-button:active { border-radius: 9px }",
    // The words of the page.
    "swell-ui { color: transparent }",
    "swell-ui { font-family: Courier }",
    "swell-disclosure { color: #fff }",
    "swell-disclosure[open] { color: #fff }",
    "swell-tab { font-family: Courier }",
    "swell-tabs:state(outline) { text-transform: uppercase; letter-spacing: 1px }",
    "swell-disclosure { text-decoration: underline }",
    "swell-app { color: #fff }",
    "swell-buton { color: #fff }",
    "swell-card-list { color: #fff }",
    // What stands around an element.
    "swell-bar-list { box-shadow: inherit }",
    "swell-card { color: inherit }",
    "swell-card { background-color: unset }",
    "swell-card { border-top-color: revert }",
    // The size of the text around it.
    "swell-link { border-width: .15em }",
    "swell-divider { box-shadow: 0 .2em red }",
  ])("%s", (css) => {
    const { kept, said } = theme(css);
    expect(kept).toBe("");
    expect(said).toContain("leaves out");
  });

  it.each([
    "swell-tabs::part(tab tab)",
    "swell-tabs::part(tab)",
    "swell-radio-option",
  ])("which segment is chosen: %s", async (name) => {
    await load(["swell-radio", "swell-radio-option"]);
    await ready();
    theme(`${name} { background: red; box-shadow: 0 0 0 2px red }`);
    const tabs = mount(
      '<swell-tabs appearance="segmented" value="a"><swell-tab label="A" value="a"></swell-tab><swell-tab label="B" value="b"></swell-tab></swell-tabs>',
    );
    const radio = mount(
      '<swell-radio appearance="segmented" value="a"><swell-radio-option value="a">A</swell-radio-option><swell-radio-option value="b">B</swell-radio-option></swell-radio>',
    );
    await expect
      .poll(() => tabs.shadowRoot?.querySelectorAll(".tab").length)
      .toBe(2);
    for (const each of [
      ...(tabs.shadowRoot?.querySelectorAll(".tab") ?? []),
      ...radio.children,
    ])
      expect(style(each).backgroundColor).toBe("rgba(0, 0, 0, 0)");
  });

  it.each([
    ["button", "14px"],
    ["outline", "14px"],
    ["segmented", "14px"],
  ])(
    "but gives a chosen %s option its fill with its color",
    async (appearance) => {
      await load(["swell-radio", "swell-radio-option"]);
      await ready();
      theme(
        "swell-radio-option:state(checked) { background: rgb(255 221 0); color: rgb(17 17 17) }",
      );
      const radio = mount(
        `<swell-radio appearance="${appearance}" value="a"><swell-radio-option value="a">A</swell-radio-option></swell-radio>`,
      );
      const option = radio.firstElementChild as HTMLElement;
      await expect
        .poll(() => style(option).backgroundColor)
        .toBe("rgb(255, 221, 0)");
      expect(style(inside(option, ".frame")).backgroundColor).toBe(
        "rgba(0, 0, 0, 0)",
      );
      expect(style(inside(option, ".label")).color).toBe("rgb(17, 17, 17)");
    },
  );

  it("covers what scrolls under the last cell of a tinted table", async () => {
    theme("swell-table::part(row) { background: rgb(0 0 255 / 10%) }");
    const table = mount<HTMLElementTagNameMap["swell-table"]>(
      '<swell-table label="A" style="width: 900px"></swell-table>',
    );
    table.columns = [{ id: "a", label: "A" }, { id: "b" }];
    table.rows = [{ id: "1", a: "One", b: "Two" }];
    const cell = () => inside(table, "tbody tr:not(.bone) > td:last-child");
    await expect.poll(cell).toBeTruthy();
    expect(style(cell()).backgroundColor).toBe("rgba(0, 0, 255, 0.1)");
    expect(style(cell(), "::after").backgroundColor).toBe(
      "rgba(0, 0, 255, 0.1)",
    );
    expect(style(cell(), "::before").backgroundColor).toBe(
      "rgb(255, 255, 255)",
    );
  });
});

describe("what a gradient holds", () => {
  it.each([
    // Without end.
    "repeating-radial-gradient(red 16000000px, blue 16000001px)",
    "repeating-conic-gradient(red 10000turn, blue 10000.001turn)",
    "repeating-linear-gradient(red calc(1px * 1e9), blue calc(1px * 1e9 + 1px))",
    "linear-gradient(red 1e9px, blue)",
    "linear-gradient(red -900%, blue)",
    "linear-gradient(red calc(1px + 1%), blue)",
    `linear-gradient(${Array(17).fill("red").join(", ")})`,
    "radial-gradient(circle at 99999px 0, red, blue)",
    // A line, an edge or a letter.
    "linear-gradient(#0000 48%, red 48% 52%, #0000 52%)",
    "linear-gradient(#0000 30%, red 50%, #0000 70%)",
    "linear-gradient(red 50%, blue 50%)",
    "linear-gradient(red 0 80%, blue)",
    "linear-gradient(#0000 51px, red 53px)",
    "linear-gradient(red, blue 100%, 100%, green 150%)",
    "linear-gradient(red, 1%, blue)",
    "linear-gradient(90deg, red, blue, green, red)",
    "linear-gradient(red 20%, blue, red 80%)",
    "linear-gradient(red, blue 90%, red)",
    "linear-gradient(red 90%, blue)",
    "linear-gradient(in hsl longer hue, red, red)",
    "repeating-linear-gradient(#0000 0 19px, red 19px 21px)",
    "repeating-linear-gradient(red 0 .02px, #0000 .02px 1.01px)",
    "conic-gradient(red, blue)",
    // A dot.
    "radial-gradient(red 2px, transparent 3px)",
    "radial-gradient(red, transparent 20%)",
    "radial-gradient(red, blue, red)",
    "radial-gradient(8px 2px at 9px 50%, red, transparent)",
    "radial-gradient(circle 4px at 9px 50%, red, transparent)",
    "radial-gradient(closest-side at 2px 50%, red, transparent)",
    // Two that let each other through.
    "linear-gradient(#fff, #0000, #fff), linear-gradient(#fff, #0000, #fff)",
  ])("that draws: %s", (value) => {
    expect(theme(`swell-card { background-image: ${value} }`).kept).toBe("");
    const { kept } = theme(
      `swell-card { background: ${value} border-box, var(--swell-color-accent) }`,
    );
    expect(kept).toBe("");
  });

  it.each([
    "background-size: 9px 2px",
    "background-size: 50%",
    "background-size: 100% 2px",
    "background-size: var(--mine)",
    "background-position: 6px 52px",
    "background-attachment: fixed",
  ])("in a tile, or cut off: %s", (css) => {
    const { kept } = theme(
      `swell-stats { background-image: linear-gradient(red, blue) } swell-stats { ${css} }`,
    );
    expect(kept.match(/\{/g)).toHaveLength(1);
  });

  it.each([
    "linear-gradient(red, blue)",
    "linear-gradient(180deg, #d8b45f 0%, #f0dca0 45%, #b58a32 100%)",
    "linear-gradient(135deg, light-dark(rgb(255 255 255 / 80%), #0004), transparent)",
    "linear-gradient(to top right in oklab, red, blue 50%, green)",
    "linear-gradient(0.25turn, transparent, var(--swell-color-accent), transparent)",
    "radial-gradient(circle at 20% 30%, var(--swell-color-accent), transparent 70%)",
    "radial-gradient(farthest-corner at top left, red, blue)",
    "radial-gradient(at 50% 0, red 0, blue)",
  ])("that runs over the whole element: %s", (value) => {
    const { kept, said } = theme(`swell-card { background-image: ${value} }`);
    expect(said).toBe("");
    expect(theme(kept)).toEqual({ kept, said: "" });
    expect(theme(`swell-card { background: ${value} }`).said).toBe("");
    expect(
      theme(`swell-card { background: ${value} no-repeat, #ffe }`).said,
    ).toBe("");
    expect(
      theme(`swell-card { background: center / cover ${value} }`).said,
    ).toBe("");
  });
});

it("a theme paints every element of the kit but swell-ui", () => {
  expect(TAGS.split(" ").map((name) => `swell-${name}`)).toEqual(
    Object.keys(ELEMENTS)
      .filter((tag) => tag !== "swell-ui")
      .sort(),
  );
});

describe("a selector without end", () => {
  it.each([
    ["a list", Array(3000).fill("swell-a").join(", ")],
    ["one", `swell-a${"[size]".repeat(300)}`],
  ])("%s leaves the rules before it as they were checked", (_, selector) => {
    const button = mount("<swell-button success>A</swell-button>");
    const before = style(button).backgroundColor;
    theme(
      `swell-button { background: red; font-family: Courier } ${selector} { color: red }`,
    );
    expect(style(button).backgroundColor).toBe(before);
    expect(style(button).fontFamily).toBe("Courier");
    expect(() => {
      setTheme("dark");
    }).not.toThrow();
  });

  it("a list keeps the elements of the kit in it", () => {
    const { kept, said } = theme(".btn, swell-button, h1 { color: red }");
    expect(kept).toMatch(/^swell-button \{ color: red; ?\}$/);
    expect(said).toContain(".btn; h1");
  });
});

describe("a shorthand with var()", () => {
  const bordered = (css: string) => {
    const card = mount("<swell-card>A</swell-card>");
    const { kept, said } = theme(`swell-card { ${css} }`);
    return { kept, said, card: style(card) };
  };

  it("draws the border, in its three parts", () => {
    const { card, said } = bordered(
      "border: 3px dashed var(--swell-color-danger)",
    );
    expect(card.borderTopWidth).toBe("3px");
    expect(card.borderTopStyle).toBe("dashed");
    expect(card.borderTopColor).toBe("rgb(215, 55, 61)");
    expect(said).toBe("");
  });

  it("draws a gradient over a color", () => {
    theme(
      "swell-card { background: radial-gradient(var(--swell-color-accent), transparent) 0 0 / 200% 100%, #ffe }",
    );
    const { kept, said } = theme(getConfig().css ?? "");
    expect(said).toBe("");
    expect(theme(kept).kept).toBe(kept);
    const card = style(mount("<swell-card>A</swell-card>"));
    expect(card.backgroundImage).toContain("radial-gradient");
    expect(card.backgroundSize).toBe("200% 100%, auto");
    expect(card.backgroundColor).toBe("rgb(255, 255, 238)");
  });

  it("draws an underline and a side with a color of the kit, and widths in em", () => {
    const { card, said } = bordered(
      "text-decoration: underline var(--swell-color-danger); border-inline-start: 0.25rem solid red",
    );
    expect(said).toBe("");
    expect(card.textDecorationLine).toBe("underline");
    expect(card.borderInlineStartWidth).toBe("4px");
  });

  it("draws a background, and its size from a rule of its own", () => {
    theme(`
      swell-card { background: linear-gradient(var(--swell-color-accent), transparent) }
      swell-card { background-size: 150% }
    `);
    const card = style(mount("<swell-card>A</swell-card>"));
    expect(card.backgroundImage).toContain("linear-gradient");
    expect(card.backgroundSize).toMatch(/^150%/);
  });

  it.each([
    "background: var(--swell-color-danger); background-size: 8px",
    "font: 700 14px/1 var(--swell-font-family)",
    "border: var(--mine)",
  ])("is reported when its parts are lost: %s", (css) => {
    const { kept, said } = bordered(css);
    expect(said).toMatch(/(border|background|font) with var\(\), whose parts/);
    expect(kept).not.toMatch(/: *;/);
    expect(theme(kept)).toEqual({ kept, said: "" });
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

  it("reports the rules in a rule, and keeps the rest", () => {
    const { kept, said } = theme(
      "swell-button { color: red; &:hover { color: blue } }",
    );
    expect(kept).toMatch(/^swell-button \{ color: red; ?\}$/);
    expect(said).toContain("the rules in swell-button");
  });

  it("keeps the order of a theme's rules, whatever they reach", () => {
    const card = mount("<swell-card>A</swell-card>");
    theme(
      "swell-card { border-style: dashed; box-shadow: 1px 1px red } swell-card { border-style: none; box-shadow: none }",
    );
    expect(style(card).borderTopColor).toBe("rgba(0, 0, 0, 0)");
    expect(style(card).boxShadow).toBe("none");
    theme("swell-card { border: none } swell-card { border: 2px dashed red }");
    expect(style(card).borderTopStyle).toBe("dashed");
    expect(style(card).borderTopColor).toBe(RED);
  });

  it.each([
    [{ font: { family: "url(x.png)" } }],
    [{ border: { large: { radius: 'image-set("x.png" 1x)' } } }],
    [{ font: { medium: { weight: "url(x.png)" } } }],
    [{ components: { button: { shadow: "var(--none) url(x.png)" } } }],
    [{ color: { accent: "rgb(" } }],
    [{ color: { accent: "red)" } }],
    [{ font: { family: '"Courier' } }],
    [{ font: { family: '"\f"' } }],
    [{ font: { family: '"\r"' } }],
    [{ font: { family: "Webdings" } }],
    [{ font: { family: ["Material Icons", "sans-serif"] } }],
    [{ color: { accent: "inherit" } }],
    [{ color: { accent: "red, 0 0 0 99px red" } }],
    [{ color: { accent: "env(x, 900px red)" } }],
    [{ color: { accent: "var(--x, 900px red)" } }],
    [{ color: { accent: "var(--swell-font-family)" } }],
    [{ color: { accent: `rgb(${"(".repeat(600)}${")".repeat(600)})` } }],
    [
      {
        color: {
          accent: `${"color-mix(in srgb,".repeat(30)}x${",red)".repeat(30)}`,
        },
      },
    ],
    [{ border: { radius: "calc(1px + [2px)" } }],
  ])("takes no address and nothing left open: %j", (config) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    configure(config);
    expect(warn).toHaveBeenCalledOnce();
    expect(getConfig()).toEqual({ theme: "light" });
  });

  it("takes a color by a variable of the page, with one in its place", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    configure({
      color: {
        accent: "var(--brand)",
        background: "var(--ground, light-dark(#fff, rgb(0 0 0 / 50%)))",
        foreground: "var(--swell-dashboard-text, #111)",
        border: " color-mix(in srgb, currentColor 20%, transparent) ",
      },
    });
    expect(warn).not.toHaveBeenCalled();
    expect(Object.keys(getConfig().color ?? {})).toHaveLength(4);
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
    expect(warn).toHaveBeenCalledTimes(3);
    expect(Object.keys(getConfig().color ?? {})).toEqual(["foreground"]);
  });
});
