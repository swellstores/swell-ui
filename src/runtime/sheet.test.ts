import { describe, expect, it } from "vitest";
import { buildConfigCss, flatten } from "./sheet.ts";

const css = (config: unknown) => buildConfigCss(flatten(config));

const REDUCED_MOTION =
  "@media (prefers-reduced-motion: reduce) { :root, swell-ui[config] { --swell-motion-duration-fast: 0ms; --swell-motion-duration-base: 0ms; --swell-motion-duration-slow: 0ms; } }";

describe("flatten", () => {
  it("reads each value at its token's name, a component's under components", () => {
    const { tokens, warnings } = flatten({
      color: { secondary: { background: "#eeeeee" } },
      control: { small: { height: "36px" } },
      field: { hover: { color: { border: "#112233" } } },
      font: { caption: { size: "13px" } },
      components: {
        button: { secondary: { color: { background: "#dddddd" } } },
        text: { heading: { font: { size: "22px" } } },
      },
    });
    expect(Object.fromEntries(tokens)).toEqual({
      "color.secondary.background": "#eeeeee",
      "control.small.height": "36px",
      "field.hover.color.border": "#112233",
      "font.caption.size": "13px",
      "button.secondary.color.background": "#dddddd",
      "text.heading.font.size": "22px",
    });
    expect(warnings).toEqual([]);
  });

  it("reports a key that names no token, such as one under variant", () => {
    const { tokens, warnings } = flatten({
      control: { size: { small: { height: "36px" } } },
    });
    expect(tokens.size).toBe(0);
    expect(warnings).toEqual([expect.stringContaining("control.size")]);
  });

  it("keeps a color pair as one value", () => {
    const { tokens } = flatten({
      color: { accent: { light: "#0a7c4a", dark: "#3ecf8e" } },
    });
    expect(tokens.get("color.accent")).toEqual({
      light: "#0a7c4a",
      dark: "#3ecf8e",
    });
  });

  it("reads settings next to the tokens", () => {
    const { settings } = flatten({
      components: {
        button: {
          appearance: "plain",
          secondary: { appearance: "filled" },
        },
      },
      field: { appearance: "filled", label: { position: "floating" } },
    });
    expect(Object.fromEntries(settings)).toEqual({
      "button.appearance": "plain",
      "button.secondary.appearance": "filled",
      "field.appearance": "filled",
      "field.label.position": "floating",
    });
  });

  it("keeps the look of fields out of control, which holds sizes", () => {
    const { tokens, warnings } = flatten({
      control: { height: "44px", field: { appearance: "filled" } },
    });
    expect(Object.fromEntries(tokens)).toEqual({ "control.height": "44px" });
    expect(warnings).toEqual([expect.stringContaining("control.field")]);
  });

  it("warns about an unknown key and skips it", () => {
    const { tokens, warnings } = flatten({
      components: { button: { colour: {} } },
    });
    expect(tokens.size).toBe(0);
    expect(warnings).toEqual([
      expect.stringContaining("components.button.colour"),
    ]);
  });

  it("warns about an invalid setting value and skips it", () => {
    const { settings, warnings } = flatten({
      components: { button: { appearance: "ghost" } },
    });
    expect(settings.size).toBe(0);
    expect(warnings).toEqual([expect.stringContaining("ghost")]);
  });

  it("warns about a component outside components", () => {
    const { warnings } = flatten({ button: {} });
    expect(warnings).toEqual([expect.stringContaining("button")]);
  });
});

describe("the applied configuration", () => {
  it("keeps the accepted values at their configuration paths", () => {
    const { config } = flatten({
      theme: "dark",
      color: { accent: "red;" },
      font: { family: ["Inter", "sans-serif"] },
      components: {
        button: {
          colour: {},
          secondary: { appearance: "filled", color: { background: "#eee" } },
        },
      },
    });
    expect(config).toEqual({
      theme: "dark",
      font: { family: ["Inter", "sans-serif"] },
      components: {
        button: {
          secondary: { appearance: "filled", color: { background: "#eee" } },
        },
      },
    });
  });
});

describe("unsafe values", () => {
  const breakout =
    'red; } input[value^="4"] { visibility: hidden; } :root { --x: 1';

  it.each([
    breakout,
    "red;",
    "red }",
    "{ red",
    "red !important",
    "red /* x",
    "x */ red",
  ])("rejects %s and warns", (accent) => {
    const { tokens, warnings } = flatten({ color: { accent } });
    expect(tokens.size).toBe(0);
    expect(warnings).toEqual([expect.stringContaining("color.accent")]);
  });

  it("rejects an unsafe theme value and an unsafe font name", () => {
    const { tokens } = flatten({
      color: { accent: { light: "red", dark: "red; }" } },
      font: { family: ["Inter", "x; } a { color: red"] },
    });
    expect(tokens.size).toBe(0);
  });

  it("keeps the stylesheet to its own rules", () => {
    expect(css({ color: { accent: breakout } })).not.toContain("visibility");
  });
});

describe("theme in flatten", () => {
  it("warns about an unknown theme", () => {
    const { theme, warnings } = flatten({ theme: "auto" });
    expect(theme).toBeUndefined();
    expect(warnings).toEqual([expect.stringContaining("auto")]);
  });
});

describe("buildConfigCss", () => {
  it("leaves color-scheme to the page without a theme and turns motion off under reduced motion", () => {
    expect(css({})).toBe(
      `:root {}\nswell-ui:not([hidden]) { display: contents; }\n${REDUCED_MOTION}`,
    );
  });

  it("writes a color pair as light-dark()", () => {
    expect(
      css({
        color: { accent: { light: "#0a7c4a", dark: "#3ecf8e" } },
      }),
    ).toContain("--swell-color-accent: light-dark(#0a7c4a, #3ecf8e);");
  });

  it("writes one color for both themes as is", () => {
    expect(css({ color: { accent: "#0a7c4a" } })).toContain(
      "--swell-color-accent: #0a7c4a;",
    );
  });

  it("quotes font names with spaces", () => {
    expect(
      css({
        font: { family: ["Inter", "Helvetica Neue", "sans-serif"] },
      }),
    ).toContain('--swell-font-family: Inter, "Helvetica Neue", sans-serif;');
  });

  it("writes tracking in em", () => {
    expect(css({ font: { tracking: -0.02 } })).toContain(
      "--swell-font-tracking: -0.02em;",
    );
  });

  it("writes component tokens by their names", () => {
    expect(
      css({
        components: {
          button: {
            secondary: { color: { border: "#d0d5dd" } },
          },
        },
      }),
    ).toContain("--swell-button-secondary-color-border: #d0d5dd;");
  });

  it.each([
    ["light", "color-scheme: light;"],
    ["dark", "color-scheme: dark;"],
    ["system", "color-scheme: light dark;"],
  ] as const)("writes the %s theme", (theme, declaration) => {
    expect(css({ theme })).toContain(declaration);
  });
});
