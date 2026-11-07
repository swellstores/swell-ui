import { describe, expect, it } from "vitest";
import { componentDocs } from "./docs.ts";

const manifest = {
  modules: [
    {
      declarations: [
        {
          tagName: "swell-radio",
          description: "A radio group.",
          cssStates: [
            {
              name: "outline",
              description: "Each option is drawn in a frame.",
            },
          ],
        },
        {
          tagName: "swell-radio-option",
          description: "One option of a radio group.",
          attributes: [
            { name: "hint", description: "Help text under the label." },
          ],
          slots: [
            { name: "end", description: "Content at the end of the row." },
          ],
          cssStates: [
            { name: "checked", description: "The option is chosen." },
          ],
        },
        { tagName: "swell-input", description: "A text field." },
      ],
    },
  ],
};

const tokens = {
  "../src/components/core/radio/tokens.json": {
    radio: {
      padding: {
        $type: "dimension",
        $value: { value: 16, unit: "px" },
        $description: "Padding.",
      },
    },
  },
};

describe("componentDocs", () => {
  it("describes the element, its states, its option element and its tokens", () => {
    const docs = componentDocs("swell-radio", manifest, tokens);
    expect(docs).toContain("A radio group.");
    expect(docs).toContain(
      "| `:state(outline)` | Each option is drawn in a frame. |",
    );
    expect(docs).toContain("### `<swell-radio-option>`");
    expect(docs).toContain("| `hint` | Help text under the label. |");
    expect(docs).toContain("| `end` | Content at the end of the row. |");
    expect(docs).toContain("| `:state(checked)` | The option is chosen. |");
    expect(docs).toContain(
      "| `radio.padding` | `--swell-radio-padding` | `16px` | Padding. |",
    );
  });

  it("says when an element reads only global tokens", () => {
    expect(componentDocs("swell-input", manifest, tokens)).toContain(
      "This component reads only global tokens; see Foundations.",
    );
  });
});
