import { describe, expect, it } from "vitest";
import button from "../components/core/button/tokens.json";
import radio from "../components/core/radio/tokens.json";
import status from "../components/core/status/tokens.json";
import { settingRows, tokenRows, tokensMarkdown } from "./tokens.ts";

describe("token tables", () => {
  it("flattens a token file into rows with the CSS variable and the default", () => {
    const rows = tokenRows(button);
    expect(rows).toContainEqual({
      name: "button.border.radius",
      css: "--swell-button-border-radius",
      default: "{border.radius}",
      description: "Corner radius of buttons.",
    });
    expect(
      rows.find((row) => row.name === "button.secondary.color.background")?.css,
    ).toBe("--swell-button-secondary-color-background");
    expect(
      rows.find((row) => row.name === "radio.border.radius"),
    ).toBeUndefined();
    expect(
      tokenRows(radio).find((row) => row.name === "radio.border.radius")
        ?.default,
    ).toBe("{border.radius}");
  });

  it("shows the alpha of a translucent color", () => {
    expect(
      tokenRows(status).find(
        (row) => row.name === "status.danger.color.background",
      )?.default,
    ).toBe("#d7373d / 9%");
  });

  it("lists the settings apart", () => {
    expect(settingRows(radio)).toContainEqual(
      expect.objectContaining({
        name: "radio.indicator.position",
        values: ["start", "end"],
        default: "start",
      }),
    );
  });

  it("writes a markdown table, or a line for a component without its own tokens", () => {
    expect(tokensMarkdown(button)).toContain(
      "| `button.border.radius`<br>`--swell-button-border-radius` | `{border.radius}` |",
    );
    expect(tokensMarkdown(undefined)).toBe(
      "This component reads only global tokens; see Foundations.",
    );
  });
});
