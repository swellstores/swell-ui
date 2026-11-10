import { createElement, createRef, type ReactElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import "../components/core/index.ts";
import type { SwellPopover } from "../components/core/popover/popover.ts";
import type { SwellQuantity } from "../components/core/quantity/quantity.ts";
import { createComponent } from "./create.ts";

const Quantity = createComponent("swell-quantity", {
  onInput: "input",
  onChange: "change",
});
const Popover = createComponent("swell-popover", { onToggle: "toggle" });
const Input = createComponent("swell-input", {});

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

  it("writes a true attribute empty and leaves a false one out", () => {
    const element = (invalid: boolean) =>
      createElement(Input, { label: "Name", invalid, error: "Required" });
    const input = render(element(true)).querySelector("swell-input") as Element;
    expect(input.getAttribute("invalid")).toBe("");
    render(element(false));
    expect(input.hasAttribute("invalid")).toBe(false);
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
