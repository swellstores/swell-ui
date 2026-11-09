import { describe, expect, it } from "vitest";
import { buildConfigCss, flatten } from "./sheet.ts";

const REDUCED_MOTION =
  "@media (prefers-reduced-motion: reduce) { :root, swell-ui[config] { --swell-motion-duration-fast: 0ms; --swell-motion-duration-base: 0ms; --swell-motion-duration-slow: 0ms; } }";

describe("flatten", () => {
  it("drops the components and variant service keys", () => {
    const { tokens } = flatten({
      components: {
        button: {
          variant: { secondary: { color: { background: "#eeeeee" } } },
        },
      },
    });
    expect(tokens.get("button.secondary.color.background")).toBe("#eeeeee");
  });

  it("drops the size service key", () => {
    const { tokens } = flatten({
      control: { size: { small: { height: "36px" } } },
    });
    expect(tokens.get("control.small.height")).toBe("36px");
  });

  it("drops the state service key", () => {
    const { tokens, warnings } = flatten({
      field: { state: { hover: { color: { border: "#112233" } } } },
    });
    expect(tokens.get("field.hover.color.border")).toBe("#112233");
    expect(warnings).toEqual([]);
  });

  it("puts a state under its service key", () => {
    const { tokens, warnings } = flatten({
      field: { hover: { color: { border: "#112233" } } },
    });
    expect(tokens.size).toBe(0);
    expect(warnings).toEqual([expect.stringContaining("field.state.hover")]);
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
          variant: { secondary: { appearance: "filled" } },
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

  it.each([
    [
      {
        components: {
          button: { secondary: { color: { background: "#eee" } } },
        },
      },
      "components.button.variant.secondary",
    ],
    [{ control: { small: { height: "30px" } } }, "control.size.small"],
    [
      { color: { secondary: { background: "#eee" } } },
      "color.variant.secondary",
    ],
  ])(
    "skips an attribute value outside its service key and names the right path",
    (config, path) => {
      const { tokens, warnings } = flatten(config);
      expect(tokens.size).toBe(0);
      expect(warnings).toEqual([expect.stringContaining(path)]);
    },
  );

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
          variant: {
            secondary: { appearance: "filled", color: { background: "#eee" } },
          },
        },
      },
    });
    expect(config).toEqual({
      theme: "dark",
      font: { family: ["Inter", "sans-serif"] },
      components: {
        button: {
          variant: {
            secondary: { appearance: "filled", color: { background: "#eee" } },
          },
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
    expect(buildConfigCss({ color: { accent: breakout } })).not.toContain(
      "visibility",
    );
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
    expect(buildConfigCss({})).toBe(
      `:root {}\nswell-ui:not([hidden]) { display: contents; }\n${REDUCED_MOTION}`,
    );
  });

  it("writes a color pair as light-dark()", () => {
    expect(
      buildConfigCss({
        color: { accent: { light: "#0a7c4a", dark: "#3ecf8e" } },
      }),
    ).toContain("--swell-color-accent: light-dark(#0a7c4a, #3ecf8e);");
  });

  it("writes one color for both themes as is", () => {
    expect(buildConfigCss({ color: { accent: "#0a7c4a" } })).toContain(
      "--swell-color-accent: #0a7c4a;",
    );
  });

  it("quotes font names with spaces", () => {
    expect(
      buildConfigCss({
        font: { family: ["Inter", "Helvetica Neue", "sans-serif"] },
      }),
    ).toContain('--swell-font-family: Inter, "Helvetica Neue", sans-serif;');
  });

  it("writes tracking in em", () => {
    expect(buildConfigCss({ font: { tracking: -0.02 } })).toContain(
      "--swell-font-tracking: -0.02em;",
    );
  });

  it("writes component tokens by their names", () => {
    expect(
      buildConfigCss({
        components: {
          button: {
            variant: { secondary: { color: { border: "#d0d5dd" } } },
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
    expect(buildConfigCss({ theme })).toContain(declaration);
  });
});
