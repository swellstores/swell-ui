import { describe, expect, it } from "vitest";
import { declaredControls } from "./controls.ts";

type Row = {
  name: string;
  control?: unknown;
  table?: { category?: string; disable?: boolean };
};

describe("declaredControls", () => {
  it("keeps the controls of the args a story declares and lists the other attributes without one", () => {
    const argTypes: Record<string, Row> = declaredControls({
      argTypes: {
        variant: { name: "variant", control: { type: "inline-radio" } },
        type: { name: "type", table: { category: "attributes" } },
        label: { name: "label" },
      },
      initialArgs: { variant: "primary", label: "Continue" },
    });
    expect(argTypes.variant?.control).toEqual({ type: "inline-radio" });
    expect(argTypes.label).toEqual({ name: "label" });
    expect(argTypes.type?.control).toEqual({ disable: true });
  });

  it("leaves slots, events and parts to the reference, unless the story declares them", () => {
    const argTypes: Record<string, Row> = declaredControls({
      argTypes: {
        start: { name: "start", table: { category: "slots" } },
        frame: { name: "frame", table: { category: "css shadow parts" } },
        input: { name: "input", table: { category: "events" } },
        end: { name: "end", table: { category: "slots" } },
      },
      initialArgs: { end: "check" },
    });
    expect(argTypes.start?.table).toEqual({ category: "slots", disable: true });
    expect(argTypes.frame?.table?.disable).toBe(true);
    expect(argTypes.input?.table?.disable).toBe(true);
    expect(argTypes.end?.table).toEqual({ category: "slots" });
  });
});
