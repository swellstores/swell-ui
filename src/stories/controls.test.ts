import { describe, expect, it } from "vitest";
import { declaredControls } from "./controls.ts";

describe("declaredControls", () => {
  it("keeps the controls of the args a story declares and lists the others without one", () => {
    const argTypes = declaredControls({
      argTypes: {
        variant: { name: "variant", control: { type: "inline-radio" } },
        type: { name: "type", control: { type: "object" } },
        start: { name: "start" },
        label: { name: "label" },
      },
      initialArgs: { variant: "primary", label: "Continue" },
    });
    expect(argTypes.variant.control).toEqual({ type: "inline-radio" });
    expect(argTypes.label).toEqual({ name: "label" });
    expect(argTypes.type).toEqual({ name: "type", control: false });
    expect(argTypes.start).toEqual({ name: "start", control: false });
  });
});
