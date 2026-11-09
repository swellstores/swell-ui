import { describe, expect, it } from "vitest";
import { contrastRatio } from "./color.ts";

describe("contrastRatio", () => {
  it("measures text on the page", () => {
    expect(contrastRatio("#ffffff", "#0e1117")).toBeCloseTo(18.9, 2);
  });

  it("does not depend on the order", () => {
    expect(contrastRatio("#3a66f5", "#ffffff")).toBeCloseTo(4.77, 2);
    expect(contrastRatio("#ffffff", "#3a66f5")).toBeCloseTo(4.77, 2);
  });
});
