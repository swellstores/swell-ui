import { describe, expect, it } from "vitest";
import { componentDescription, componentReference } from "./docs.ts";

const manifest = {
  modules: [
    {
      path: "src/components/core/radio/radio.ts",
      declarations: [
        {
          tagName: "swell-radio",
          description: "A radio group.",
          slots: [{ name: "", description: "The options." }],
          cssParts: [{ name: "options", description: "The row of options." }],
          members: [
            { kind: "field", name: "value", description: "The value." },
            {
              kind: "method",
              name: "choose",
              parameters: [{ name: "value" }],
              description: "Chooses\nan option.",
            },
            { kind: "method", name: "focus" },
          ],
          events: [{ name: "change", description: "The choice changed." }],
          cssStates: [
            {
              name: "outline",
              description: "Each option is drawn in a frame.",
            },
          ],
        },
      ],
    },
    {
      path: "src/components/core/radio/radio-option.ts",
      declarations: [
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
      ],
    },
    {
      path: "src/components/core/input/input.ts",
      declarations: [{ tagName: "swell-input", description: "A text field." }],
    },
    {
      path: "src/components/core/lookup/lookup.ts",
      declarations: [
        {
          tagName: "swell-lookup",
          description: "A text field with suggestions.",
        },
      ],
    },
    {
      path: "src/components/core/lookup/lookup-list.ts",
      declarations: [
        {
          tagName: "swell-lookup-list",
          description: "The list of a lookup's suggestions.",
          slots: [{ name: "", description: "The suggestions." }],
        },
      ],
    },
    {
      path: "src/components/core/lookup/lookup-option.ts",
      declarations: [
        {
          tagName: "swell-lookup-option",
          description: "One suggestion of a lookup.",
        },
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

describe("componentDescription", () => {
  it("is the element's own description, without its reference", () => {
    expect(componentDescription("swell-radio", manifest)).toBe(
      "A radio group.",
    );
  });
});

describe("componentReference", () => {
  it("lists the element's states, its option element and its tokens", () => {
    const docs = componentReference("swell-radio", manifest, tokens);
    expect(docs).not.toContain("A radio group.");
    expect(docs).toContain(
      "### Methods\n| Method | Description |\n|---|---|\n| `choose(value)` | Chooses an option. |\n\n",
    );
    expect(docs).toContain("### Slots\n| Slot | Description |");
    expect(docs).toContain("| `(default)` | The options. |");
    expect(docs).toContain("### CSS parts\n| Part | Description |");
    expect(docs).toContain("| `options` | The row of options. |");
    expect(docs).toContain("### Events\n| Event | Description |");
    expect(docs).toContain("| `change` | The choice changed. |");
    expect(docs).toContain("### CSS states");
    expect(docs).toContain("#### Attributes");
    expect(docs).toContain(
      "| `:state(outline)` | Each option is drawn in a frame. |",
    );
    expect(docs).toContain("### `<swell-radio-option>`");
    expect(docs).toContain("| `hint` | Help text under the label. |");
    expect(docs).toContain("| `end` | Content at the end of the row. |");
    expect(docs).toContain("| `:state(checked)` | The option is chosen. |");
    expect(docs).toContain(
      "| `radio.padding`<br>`--swell-radio-padding` | `16px` | Padding. |",
    );
  });

  it("describes a list element before the option element", () => {
    const docs = componentReference("swell-lookup", manifest, tokens);
    const list = docs.indexOf("### `<swell-lookup-list>`");
    expect(list).toBeGreaterThan(-1);
    expect(docs).toContain("The list of a lookup's suggestions.");
    expect(docs).toContain("| `(default)` | The suggestions. |");
    expect(docs.indexOf("### `<swell-lookup-option>`")).toBeGreaterThan(list);
  });

  it("says when an element reads only global tokens", () => {
    expect(componentReference("swell-input", manifest, tokens)).toContain(
      "This component reads only global tokens; see Foundations.",
    );
  });
});
