import { describe, expect, it } from "vitest";
import * as chart from "./index.ts";

describe("the chart module", () => {
  it("defines its elements", () => {
    expect(customElements.get("swell-bar-chart")).toBe(chart.SwellBarChart);
    expect(customElements.get("swell-bar-list")).toBe(chart.SwellBarList);
    expect(customElements.get("swell-donut-chart")).toBe(chart.SwellDonutChart);
    expect(customElements.get("swell-line-chart")).toBe(chart.SwellLineChart);
  });
});
