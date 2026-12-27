import { createElement, createRef, type ReactElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import "../components/chart/line-chart/line-chart.ts";
import type { SwellLineChart } from "../components/chart/line-chart/line-chart.ts";
import "../components/core/index.ts";
import type { SwellPopover } from "../components/core/popover/popover.ts";
import type { SwellQuantity } from "../components/core/quantity/quantity.ts";
import "../components/core/table/table.ts";
import type { SwellTable } from "../components/core/table/table.ts";
import { createComponent } from "./create.ts";

const Quantity = createComponent(
  "swell-quantity",
  { onInput: "input", onChange: "change" },
  ["value", "name", "disabled", "busy"],
);
const Popover = createComponent("swell-popover", { onToggle: "toggle" }, [
  "open",
]);
const Input = createComponent("swell-input", {}, [
  "value",
  "name",
  "disabled",
  "invalid",
]);
const Table = createComponent("swell-table", { onSort: "sort" }, [
  "columns",
  "rows",
  "sort",
]);
const LineChart = createComponent("swell-line-chart", {}, [
  "category",
  "value",
  "compare",
  "format",
]);
const Disclosure = createComponent("swell-disclosure", {}, ["open"]);

let root: Root | undefined;

function render(element: ReactElement): HTMLElement {
  const container = document.createElement("div");
  document.body.append(container);
  root ??= createRoot(container);
  flushSync(() => root?.render(element));
  return container;
}

afterEach(() => {
  root?.unmount();
  root = undefined;
  document.body.replaceChildren();
});

describe("createComponent", () => {
  it("sets the element's own properties and passes the rest as attributes", () => {
    const container = render(
      createElement(Quantity, {
        value: 5,
        max: "9",
        "aria-label": "Quantity",
      }),
    );
    const quantity = container.querySelector("swell-quantity") as SwellQuantity;
    expect(quantity.value).toBe(5);
    expect(quantity.getAttribute("value")).toBeNull();
    expect(quantity.getAttribute("max")).toBe("9");
    expect(quantity.getAttribute("aria-label")).toBe("Quantity");
  });

  it("sets a property again only when it changes, so the user's count stays", () => {
    const element = (count: number) =>
      createElement(Quantity, { value: count, "aria-label": "Quantity" });
    const quantity = render(element(2)).querySelector(
      "swell-quantity",
    ) as SwellQuantity;
    quantity.value = 7;
    render(element(2));
    expect(quantity.value).toBe(7);
    render(element(3));
    expect(quantity.value).toBe(3);
  });

  it("renders children, and nothing for a boolean child, without writing them to the element", () => {
    const element = (child: ReactElement | boolean) =>
      createElement(Disclosure, { "aria-label": "More" }, child);
    const container = render(element(false));
    const disclosure = container.querySelector("swell-disclosure") as Element;
    expect(disclosure.childElementCount).toBe(0);
    expect(disclosure.hasAttribute("children")).toBe(false);
    render(element(true));
    expect(disclosure.childElementCount).toBe(0);
    render(element(createElement("p", null, "Text")));
    expect(disclosure.querySelector("p")?.textContent).toBe("Text");
  });

  it("writes a true attribute empty and leaves a false one out", () => {
    const element = (toggle: boolean) =>
      createElement(
        Disclosure,
        { toggle },
        createElement("button", { slot: "trigger" }, "More"),
      );
    const disclosure = render(element(true)).querySelector(
      "swell-disclosure",
    ) as Element;
    expect(disclosure.getAttribute("toggle")).toBe("");
    render(element(false));
    expect(disclosure.hasAttribute("toggle")).toBe(false);
  });

  it("hides the element with hidden, as on a native element", () => {
    const element = (hidden: boolean) =>
      createElement(Quantity, { "aria-label": "Quantity", hidden });
    const quantity = render(element(true)).querySelector(
      "swell-quantity",
    ) as HTMLElement;
    expect(quantity.hidden).toBe(true);
    render(element(false));
    expect(quantity.hidden).toBe(false);
  });

  it("writes className as the class and ARIA and data booleans as text", () => {
    const quantity = render(
      createElement(Quantity, {
        "aria-label": "Quantity",
        className: "line",
        "aria-expanded": false,
        "data-open": true,
      }),
    ).querySelector("swell-quantity") as Element;
    expect(quantity.getAttribute("class")).toBe("line");
    expect(quantity.getAttribute("aria-expanded")).toBe("false");
    expect(quantity.getAttribute("data-open")).toBe("true");
  });

  it("leaves the element as it is when a prop goes, and turns a boolean off", () => {
    const input = render(
      createElement(Input, {
        label: "Email",
        value: "ada@example.com",
        name: "email",
        disabled: true,
      }),
    ).querySelector("swell-input") as HTMLElement & {
      value: string;
      name: string;
      disabled: boolean;
    };
    render(createElement(Input, { label: "Email" }));
    expect([input.value, input.name, input.disabled]).toEqual([
      "ada@example.com",
      "email",
      false,
    ]);
  });

  it("has a property that holds data start over when its prop goes, and keeps the sort the user chose", () => {
    const table = render(
      createElement(Table, {
        "aria-label": "Repairs",
        columns: [{ id: "number", label: "Number" }],
        rows: [{ number: "R-1" }],
        sort: "number",
      }),
    ).querySelector("swell-table") as SwellTable;
    render(createElement(Table, { "aria-label": "Repairs" }));
    expect([table.columns, table.rows, table.sort]).toEqual([[], [], "number"]);
  });

  it("has a field and a format start over when their prop goes", () => {
    const chart = render(
      createElement(LineChart, {
        "aria-label": "Sales",
        category: ({ day }: { day: string }) => day,
        value: "sales",
        compare: "before",
        format: { style: "percent" },
      }),
    ).querySelector("swell-line-chart") as SwellLineChart;
    render(createElement(LineChart, { "aria-label": "Sales" }));
    expect([chart.category, chart.value, chart.compare, chart.format]).toEqual([
      "",
      "sales",
      "",
      undefined,
    ]);
  });

  it("writes a member it can't set, such as form, as an attribute", () => {
    const quantity = render(
      createElement(Quantity, { "aria-label": "Quantity", form: "checkout" }),
    ).querySelector("swell-quantity") as Element;
    expect(quantity.getAttribute("form")).toBe("checkout");
  });

  it("calls the latest handler of each event the element fires", () => {
    const first = vi.fn();
    const second = vi.fn();
    const element = (onToggle: (event: Event) => void) =>
      createElement(
        Popover,
        { "aria-label": "Menu", onToggle },
        createElement("button", { slot: "trigger" }, "Open"),
      );
    const popover = render(element(first)).querySelector(
      "swell-popover",
    ) as SwellPopover;
    render(element(second));
    popover.dispatchEvent(new Event("toggle"));
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    expect(second.mock.calls[0]?.[0]).toBeInstanceOf(Event);
  });

  it("keeps the cleanup a callback ref returns", () => {
    const cleanup = vi.fn();
    render(
      createElement(Quantity, { "aria-label": "Quantity", ref: () => cleanup }),
    );
    root?.unmount();
    root = undefined;
    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it("forwards its ref to the element and renders its children inside", () => {
    const ref = createRef<HTMLElement>();
    const container = render(
      createElement(
        Popover,
        { ref, "aria-label": "Menu" },
        createElement("button", { slot: "trigger" }, "Open"),
      ),
    );
    expect(ref.current).toBe(container.querySelector("swell-popover"));
    expect(ref.current?.querySelector("button")?.textContent).toBe("Open");
  });
});
