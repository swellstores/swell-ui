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
        background: token(
          "color",
          color("#ffffff"),
          ext({ contrast: [{ token: "color.foreground", ratio: 4.5 }] }),
        ),
        foreground: token("color", color("#0e1117")),
        border: token(
          "color",
          color("#87888b"),
          ext({
            mix: {
              of: "color.foreground",
              amount: 0.5,
              into: "color.background",
            },
          }),
        ),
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
          attributes: { variant: ["secondary"] },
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
        secondary: { color: { background: token("color", "{color.border}") } },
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
        f[BUTTON].button.$extensions["is.swell.ui"].attributes.size = ["small"];
      }),
      "button",
      "small",
    );
    expectMessage(
      edit((f) => {
        f[BUTTON].button.$extensions["is.swell.ui"].attributes = {
          variant: ["secondary", "color"],
        };
      }),
      "button",
      "color",
    );
    expectMessage(
      edit((f) => {
        const attributes =
          f[BUTTON].button.$extensions["is.swell.ui"].attributes;
        attributes.type = ["secondary"];
      }),
      "button",
      "secondary",
    );
  });

  it("6: a component token under an attribute value doesn't reference its own group-level token", () => {
    expectMessage(
      edit((f) => {
        f[BUTTON].button.secondary.color.background.$value =
          "{button.color.background}";
      }),
      "button.secondary.color.background",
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

  it("8: contrast pairs exist and meet their ratio in both themes", () => {
    expectMessage(
      edit((f) => {
        f["tokens/color.json"].color.background.$extensions[
          "is.swell.ui"
        ].contrast = [{ token: "size.height", ratio: 4.5 }];
      }),
      "color.background",
      "size.height",
    );
    expectMessage(
      edit((f) => {
        f["tokens/color.dark.json"].color.foreground = dark(
          "color",
          color("#222222"),
        );
      }),
      "color.background",
      "dark",
    );
  });

  it("9: a mix reproduces its concrete values", () => {
    expectMessage(
      edit((f) => {
        f["tokens/color.dark.json"].color.border = dark(
          "color",
          color("#000000"),
        );
      }),
      "color.border",
      "mix",
      "dark",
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
