import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { loadContract, type ReadJson } from "./contract.ts";
import { tokenFilesOnDisk } from "./files.ts";
import { validateContract } from "./validate.ts";

type Files = Record<string, unknown>;

const color = (hex: string) => {
  const parts = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return { colorSpace: "srgb", components: parts, hex };
};
const ext = (data: object) => ({ $extensions: { "is.swell.ui": data } });
const token = (type: string, value: unknown, extra: object = {}) => ({
  $type: type,
  $value: value,
  $description: "A token.",
  ...extra,
});
const dark = (type: string, value: unknown) => ({ $type: type, $value: value });

const BUTTON = "src/components/core/button/tokens.json";

function fixture(): Files {
  return {
    "resolver.json": {
      sets: {
        global: {
          sources: [
            { $ref: "tokens/color.json" },
            { $ref: "tokens/size.json" },
          ],
        },
        components: { sources: [{ $ref: BUTTON }] },
      },
      modifiers: {
        theme: {
          contexts: { light: [], dark: [{ $ref: "tokens/color.dark.json" }] },
        },
      },
    },
    "tokens/color.json": {
      color: {
        ...ext({ attributes: { variant: ["secondary"] } }),
        background: token("color", color("#ffffff")),
        foreground: token("color", color("#0e1117")),
        border: token("color", color("#87888b")),
        secondary: {
          background: token("color", "{color.border}"),
          foreground: token("color", "{color.foreground}"),
          border: token("color", "{color.border}"),
          accent: token("color", "{color.foreground}"),
        },
      },
    },
    "tokens/color.dark.json": {
      color: {
        background: dark("color", color("#14171d")),
        foreground: dark("color", color("#e8eaef")),
        border: dark("color", color("#7e8186")),
      },
    },
    "tokens/size.json": {
      size: {
        height: token("dimension", { value: 44, unit: "px" }),
        tracking: token("number", 0, ext({ unit: "em" })),
      },
    },
    [BUTTON]: {
      button: {
        ...ext({
          attributes: { size: ["small"] },
          states: ["hover"],
          settings: {
            appearance: {
              description: "How it is drawn.",
              values: ["filled", "outline"],
              default: "filled",
            },
          },
        }),
        height: token("dimension", "{size.height}"),
        color: {
          background: token("color", "{color.foreground}"),
          foreground: token("color", "{color.background}"),
        },
        small: { color: { background: token("color", "{color.border}") } },
        hover: { color: { background: token("color", "{color.border}") } },
      },
    },
  };
}

function check(
  files: Files,
  onDisk = Object.keys(files).filter((f) => f !== "resolver.json"),
) {
  const read: ReadJson = (path) => structuredClone(files[path]);
  return validateContract(loadContract("/repo", read), onDisk);
}

function edit(change: (files: Files & Record<string, any>) => void) {
  const files = fixture();
  change(files);
  return check(files);
}

const expectMessage = (messages: string[], ...parts: string[]) =>
  expect(messages).toEqual(
    expect.arrayContaining([
      expect.stringMatching(new RegExp(parts.map(escape).join(".*"))),
    ]),
  );
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

describe("validateContract", () => {
  it("accepts the fixture", () => {
    expect(check(fixture())).toEqual([]);
  });

  it("accepts the repository contract", () => {
    const root = fileURLToPath(new URL("../../", import.meta.url));
    expect(
      validateContract(loadContract(root), tokenFilesOnDisk(root)),
    ).toEqual([]);
  });

  it("1: a file holds one group named after its file or folder", () => {
    expectMessage(
      edit((f) => {
        f["tokens/size.json"] = { sizes: f["tokens/size.json"].size };
      }),
      "tokens/size.json",
      "size",
    );
    expectMessage(
      edit((f) => {
        f[BUTTON].link = {};
      }),
      BUTTON,
      "one group",
    );
  });

  it("2: a token name is defined once and CSS names stay unique", () => {
    expectMessage(
      edit((f) => {
        f["tokens/size.json"].size["height-x"] = token("dimension", {
          value: 1,
          unit: "px",
        });
        f["tokens/size.json"].size.height = {
          x: token("dimension", { value: 1, unit: "px" }),
        };
      }),
      "--swell-size-height-x",
    );
  });

  it("3: a global group and a component have different names", () => {
    expectMessage(
      edit((f) => {
        f["resolver.json"].sets.components.sources.push({
          $ref: "src/components/core/color/tokens.json",
        });
        f["src/components/core/color/tokens.json"] = {
          color: { x: token("dimension", { value: 1, unit: "px" }) },
        };
      }),
      "color",
      "global",
    );
  });

  it("4: tokens are complete and dark values match their base token", () => {
    expectMessage(
      edit((f) => {
        delete f["tokens/size.json"].size.height.$description;
      }),
      "size.height",
      "$description",
    );
    expectMessage(
      edit((f) => {
        f["tokens/color.dark.json"].color.accent = dark(
          "color",
          color("#000000"),
        );
      }),
      "color.accent",
      "tokens/color.dark.json",
    );
    expectMessage(
      edit((f) => {
        f["tokens/color.dark.json"].color.foreground = dark("dimension", {
          value: 1,
          unit: "px",
        });
      }),
      "color.foreground",
      "$type",
    );
  });

  it("5: attribute values are listed, present and distinct", () => {
    expectMessage(
      edit((f) => {
        f[BUTTON].button.$extensions["is.swell.ui"].attributes.size = [
          "small",
          "large",
        ];
      }),
      "button",
      "large",
    );
    expectMessage(
      edit((f) => {
        f[BUTTON].button.$extensions["is.swell.ui"].attributes = {
          size: ["small", "color"],
        };
      }),
      "button",
      "color",
    );
    expectMessage(
      edit((f) => {
        f[BUTTON].button.$extensions["is.swell.ui"].attributes = {
          size: ["small", "indicator"],
        };
      }),
      "button",
      "indicator",
      "part or property",
    );
    expectMessage(
      edit((f) => {
        const attributes =
          f[BUTTON].button.$extensions["is.swell.ui"].attributes;
        attributes.type = ["small"];
      }),
      "button",
      "small",
    );
  });

  it("6: a component token under an attribute value doesn't reference its own group-level token", () => {
    expectMessage(
      edit((f) => {
        f[BUTTON].button.small.color.background.$value =
          "{button.color.background}";
      }),
      "button.small.color.background",
      "button.color.background",
    );
  });

  it("7: references exist, keep the type, have no cycle and point the right way", () => {
    expectMessage(
      edit((f) => {
        f[BUTTON].button.color.background.$value = "{color.nope}";
      }),
      "button.color.background",
      "color.nope",
    );
    expectMessage(
      edit((f) => {
        f[BUTTON].button.color.background.$value = "{size.height}";
      }),
      "button.color.background",
      "type",
    );
    expectMessage(
      edit((f) => {
        f[BUTTON].button.color.background.$value = "{button.color.foreground}";
        f[BUTTON].button.color.foreground.$value = "{button.color.background}";
      }),
      "cycle",
    );
    expectMessage(
      edit((f) => {
        f["tokens/color.json"].color.foreground.$value =
          "{button.color.background}";
      }),
      "color.foreground",
      "button.color.background",
    );
  });

  it("9: states are listed, present and distinct words", () => {
    expectMessage(
      edit((f) => {
        f[BUTTON].button.$extensions["is.swell.ui"].states = ["hover", "press"];
      }),
      "button",
      "state",
      "press",
      "subgroup",
    );
    expectMessage(
      edit((f) => {
        f[BUTTON].button.$extensions["is.swell.ui"].states = [
          "hover",
          "radius",
        ];
        f[BUTTON].button.radius = { color: {} };
      }),
      "button",
      "state",
      "radius",
      "part or property",
    );
    expectMessage(
      edit((f) => {
        f[BUTTON].button.$extensions["is.swell.ui"].states = ["hover", "small"];
      }),
      "button",
      "small",
      "attribute value",
    );
  });

  it("9c: a state follows the group", () => {
    expectMessage(
      edit((f) => {
        f[BUTTON].button.small.hover = {
          color: { background: token("color", "{color.border}") },
        };
      }),
      "button.small.hover.color.background",
      "state",
    );
  });

  it("9e: variants are palettes of color, which components take with variants: true", () => {
    expectMessage(
      edit((f) => {
        delete f["tokens/color.json"].color.secondary.accent;
      }),
      "color.secondary",
      "accent",
    );
    expectMessage(
      edit((f) => {
        f[BUTTON].button.$extensions["is.swell.ui"].attributes.variant = [
          "small",
        ];
      }),
      "button",
      "lists variant values",
    );
    expectMessage(
      edit((f) => {
        f["tokens/size.json"].size.$extensions = {
          "is.swell.ui": { variants: true },
        };
      }),
      "size",
      "takes no variants",
    );
    const takingVariants = (f: Files & Record<string, any>) => {
      const button = f[BUTTON].button as Record<string, any>;
      button.$extensions["is.swell.ui"].variants = true;
      button.$extensions["is.swell.ui"].attributes = {};
      button.$extensions["is.swell.ui"].states = [];
      delete button.small;
      delete button.hover;
      return button;
    };
    expect(edit(takingVariants)).toEqual([]);
    expectMessage(
      edit((f) => {
        takingVariants(f).secondary = {
          height: token("dimension", "{size.height}"),
        };
      }),
      "button.secondary.height",
      "holds settings and the component's colors",
    );
    // The component's color for a variant defaults to the palette's, so nothing changes until a host sets it
    expect(
      edit((f) => {
        takingVariants(f).secondary = {
          color: { background: token("color", "{color.secondary.background}") },
        };
      }),
    ).toEqual([]);
    expectMessage(
      edit((f) => {
        takingVariants(f).secondary = {
          color: { background: token("color", "{color.border}") },
        };
      }),
      "button.secondary.color.background",
      "defaulting to the same role in color.secondary",
    );
    // Under a state, the component's color for a variant defaults to the palette's there
    const withHover = (f: Files & Record<string, any>, value: string) => {
      const button = takingVariants(f);
      button.$extensions["is.swell.ui"].states = ["hover"];
      button.hover = {
        color: { background: token("color", "{button.color.background}") },
      };
      f["tokens/color.json"].color.secondary.hover = {
        background: token("color", "{color.secondary.background}"),
      };
      button.secondary = {
        hover: { color: { background: token("color", value) } },
      };
    };
    expect(
      edit((f) => withHover(f, "{color.secondary.hover.background}")),
    ).toEqual([]);
    expectMessage(
      edit((f) => withHover(f, "{color.secondary.background}")),
      "button.secondary.hover.color.background",
      "defaulting to the same role in color.secondary",
    );
    expectMessage(
      edit((f) => {
        takingVariants(f).color.ring = token("color", "{color.border}");
      }),
      "button.color.ring",
      "palette roles",
    );
    expectMessage(
      edit((f) => {
        takingVariants(f).hover = {
          color: { background: token("color", "{color.border}") },
        };
      }),
      "button.hover.color.background",
      "color part",
    );
    // A state the group lists has a color part of its own
    expect(
      edit((f) => {
        const button = takingVariants(f);
        button.$extensions["is.swell.ui"].states = ["hover"];
        button.hover = {
          color: { background: token("color", "{color.border}") },
        };
      }),
    ).toEqual([]);
  });

  it("9e: a variant may hold its palette roles under the pointer, in hover", () => {
    expect(
      edit((f) => {
        f["tokens/color.json"].color.secondary.hover = {
          background: token("color", "{color.secondary.background}"),
        };
      }),
    ).toEqual([]);
    expectMessage(
      edit((f) => {
        f["tokens/color.json"].color.secondary.hover = {
          ring: token("color", "{color.border}"),
        };
      }),
      "color.secondary.hover.ring",
      "under the pointer",
    );
    // A misspelled role right under a variant is no role
    expectMessage(
      edit((f) => {
        f["tokens/color.json"].color.secondary.backgrond = token(
          "color",
          "{color.border}",
        );
      }),
      "color.secondary.backgrond",
      "palette roles",
    );
  });

  it("9d: group extensions are attributes, states and settings", () => {
    expectMessage(
      edit((f) => {
        f[BUTTON].button.$extensions["is.swell.ui"].state = ["hover"];
      }),
      "button",
      "state",
      "unknown",
    );
  });

  it("9a: ring and shadow are color roles, not attribute values or states", () => {
    for (const word of ["ring", "shadow"]) {
      expectMessage(
        edit((f) => {
          f[BUTTON].button.$extensions["is.swell.ui"].states = ["hover", word];
          f[BUTTON].button[word] = { color: {} };
        }),
        "button",
        word,
        "part or property",
      );
    }
  });

  it("9b: a default is a value or a reference, never a mix", () => {
    expectMessage(
      edit((f) => {
        f["tokens/color.json"].color.border.$extensions = {
          "is.swell.ui": {
            mix: {
              of: "color.foreground",
              amount: 0.5,
              into: "color.background",
            },
          },
        };
      }),
      "color.border",
      "mix",
    );
  });

  it("10: a setting's default is one of its values", () => {
    expectMessage(
      edit((f) => {
        f[BUTTON].button.$extensions[
          "is.swell.ui"
        ].settings.appearance.default = "ghost";
      }),
      "button.appearance",
      "ghost",
    );
  });

  it("11: unit is em and only on number tokens", () => {
    expectMessage(
      edit((f) => {
        f["tokens/size.json"].size.tracking.$extensions["is.swell.ui"].unit =
          "px";
      }),
      "size.tracking",
      "unit",
    );
    expectMessage(
      edit((f) => {
        f["tokens/size.json"].size.height.$extensions = {
          "is.swell.ui": { unit: "em" },
        };
      }),
      "size.height",
      "unit",
    );
  });

  it("13: a shadow holds its geometry and references a color token for its color", () => {
    const px = (value: number) => ({ value, unit: "px" });
    const shadow = (color: unknown, geometry: object = {}) =>
      token("shadow", {
        color,
        offsetX: px(0),
        offsetY: px(12),
        blur: px(24),
        spread: px(-16),
        ...geometry,
      });
    expect(
      edit((f) => {
        f[BUTTON].button.shadow = shadow("{button.color.background}");
      }),
    ).toEqual([]);
    expectMessage(
      edit((f) => {
        f[BUTTON].button.shadow = shadow(color("#000000"));
      }),
      "button.shadow",
      "color",
    );
    expectMessage(
      edit((f) => {
        f[BUTTON].button.shadow = shadow("{size.height}");
      }),
      "button.shadow",
      "color",
    );
    expectMessage(
      edit((f) => {
        f[BUTTON].button.shadow = shadow("{button.color.background}", {
          blur: undefined,
        });
      }),
      "button.shadow",
      "blur",
    );
    expectMessage(
      edit((f) => {
        f[BUTTON].button.shadow = shadow("{button.color.background}", {
          blur: 24,
        });
      }),
      "button.shadow",
      "blur",
    );
    expectMessage(
      edit((f) => {
        f[BUTTON].button.shadow = shadow("{button.color.background}", {
          inset: true,
        });
      }),
      "button.shadow",
      "inset",
    );
    expectMessage(
      edit((f) => {
        f["tokens/size.json"].size.shadow = shadow("{button.color.background}");
      }),
      "size.shadow",
      "component token",
    );
    expectMessage(
      edit((f) => {
        f["tokens/color.json"].color.glow = shadow("{color.foreground}");
        f["tokens/color.dark.json"].color.glow = dark("shadow", {
          color: "{color.background}",
        });
      }),
      "color.glow",
      "dark",
    );
  });

  it("12: resolver.json lists every token file and only existing ones", () => {
    const files = fixture();
    expectMessage(
      check(
        files,
        [...Object.keys(files), "tokens/extra.json"].filter(
          (f) => f !== "resolver.json",
        ),
      ),
      "tokens/extra.json",
    );
    delete files["tokens/size.json"];
    expectMessage(
      check(
        files,
        Object.keys(files).filter((f) => f !== "resolver.json"),
      ),
      "tokens/size.json",
    );
  });
});
