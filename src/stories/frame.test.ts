import { describe, expect, it } from "vitest";
import { BRANDS } from "./brands.ts";
import { frameSettings } from "./frame.ts";

describe("frameSettings", () => {
  it("shows both themes by default and one when chosen", () => {
    expect(frameSettings({}, {}).themes).toEqual(["light", "dark"]);
    expect(frameSettings({ theme: "both" }, {}).themes).toEqual([
      "light",
      "dark",
    ]);
    expect(frameSettings({ theme: "dark" }, {}).themes).toEqual(["dark"]);
    expect(frameSettings({ theme: "light" }, {}).themes).toEqual(["light"]);
  });

  it("draws one theme for a story that asks for it, unless the toolbar picks one", () => {
    expect(frameSettings({}, { swellTheme: "dark" }).themes).toEqual(["dark"]);
    expect(
      frameSettings({ theme: "both" }, { swellTheme: "light" }).themes,
    ).toEqual(["light"]);
    expect(
      frameSettings({ theme: "dark" }, { swellTheme: "light" }).themes,
    ).toEqual(["dark"]);
  });

  it("follows the direction", () => {
    expect(frameSettings({}, {}).dir).toBe("ltr");
    expect(frameSettings({ direction: "rtl" }, {}).dir).toBe("rtl");
  });

  it("lays the story's configuration over the brand's, deeply", () => {
    BRANDS.test = {
      color: { accent: "#ff0000" },
      control: { height: "40px" },
      field: { appearance: "filled" },
    };
    try {
      expect(
        frameSettings(
          { brand: "test" },
          {
            swellConfig: {
              field: { label: { position: "floating" } },
            },
          },
        ).config,
      ).toEqual({
        color: { accent: "#ff0000" },
        control: { height: "40px" },
        field: { appearance: "filled", label: { position: "floating" } },
      });
    } finally {
      delete BRANDS.test;
    }
  });

  it("falls back to the default brand", () => {
    expect(frameSettings({ brand: "missing" }, {}).config).toEqual(
      BRANDS.default,
    );
  });
});
