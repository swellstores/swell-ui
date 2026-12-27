import { afterEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { mount, tabFromField } from "../../../testing/probe.ts";
import type { SwellBarList } from "./bar-list.ts";
import "./bar-list.ts";

const products = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    product: { name: `Product ${index + 1}` },
    sales: (index + 1) * 10,
  }));

const drawn = () => new Promise((resolve) => setTimeout(resolve));

async function list(rows: unknown, attributes = ""): Promise<SwellBarList> {
  const el = mount<HTMLElement>(
    `<div lang="en-US" style="width: 600px"><swell-bar-list aria-label="Best products" category="product.name" value="sales" ${attributes}></swell-bar-list></div>`,
  ).firstElementChild as SwellBarList;
  el.rows = rows as object[];
  await drawn();
  return el;
}

const all = (el: Element, selector: string) =>
  [
    ...(el.shadowRoot?.querySelectorAll<HTMLElement>(selector) ?? []),
  ] as HTMLElement[];
/** The rows a reader sees, as a name and a number. */
const seen = (el: Element) =>
  all(el, "li")
    .filter((item) => item.checkVisibility())
    .map((item) => [
      item.querySelector(".name")?.textContent,
      item.querySelector("b")?.textContent,
    ]);
const button = (el: Element) => all(el, "swell-button")[0] as HTMLElement;

afterEach(() => document.body.replaceChildren());

describe("swell-bar-list", () => {
  it("lists the largest first, each bar as long as its share of the largest", async () => {
    const el = await list(products(3));
    expect(seen(el)).toEqual([
      ["Product 3", "30"],
      ["Product 2", "20"],
      ["Product 1", "10"],
    ]);
    const [first, second] = all(el, ".bar");
    expect(first?.offsetWidth).toBe(600);
    expect(second?.offsetWidth).toBe(400);
    expect(button(el).hidden).toBe(true);
    await expect
      .element(page.getByRole("figure", { name: "Best products" }))
      .toBeInTheDocument();
    expect(page.getByRole("listitem").elements()).toHaveLength(3);
  });

  it("writes a code that isn't a month as it is", async () => {
    const el = await list([{ product: { name: "1042-07" }, sales: 1 }]);
    expect(seen(el)).toEqual([["1042-07", "1"]]);
  });

  it("puts negative and missing numbers last, without a bar", async () => {
    const el = await list([
      { product: { name: "None" } },
      { product: { name: "Loss" }, sales: -5 },
      { product: null, sales: "7" },
      { product: { name: "Zero" }, sales: 0 },
    ]);
    expect(seen(el)).toEqual([
      ["–", "7"],
      ["Zero", "0"],
      ["Loss", "-5"],
      ["None", "–"],
    ]);
    expect(all(el, ".bar").map((bar) => bar.hidden)).toEqual([
      false,
      true,
      true,
      true,
    ]);
  });

  it("shows eight records, then all of them with the button, which keeps the focus", async () => {
    tabFromField();
    const el = await list(products(11));
    expect(seen(el)).toHaveLength(8);
    expect(button(el).textContent).toBe("Show all");
    expect(button(el).getAttribute("aria-expanded")).toBe("false");
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    await drawn();
    expect(seen(el)).toHaveLength(11);
    expect(button(el).textContent).toBe("Show less");
    expect(button(el).getAttribute("aria-expanded")).toBe("true");
    expect(el.shadowRoot?.activeElement).toBe(button(el));
    await userEvent.click(button(el));
    await drawn();
    expect(seen(el)).toHaveLength(8);
  });

  it("takes another limit and other words", async () => {
    const el = await list(
      products(5),
      'limit="3" more-label="All" less-label="Best"',
    );
    expect(seen(el)).toHaveLength(3);
    expect(button(el).textContent).toBe("All");
    el.limit = 5;
    await drawn();
    expect(seen(el)).toHaveLength(5);
    expect(button(el).hidden).toBe(true);
  });

  it("says that there is nothing without records", async () => {
    const el = await list(null);
    expect(all(el, ".empty")[0]?.textContent).toBe("Nothing here yet.");
    expect(all(el, "ul")[0]?.hidden).toBe(true);
  });

  it("cuts a long name and keeps its number whole", async () => {
    const el = await list([
      { product: { name: "A very long name ".repeat(8) }, sales: 184250000.5 },
    ]);
    (el.parentElement as HTMLElement).style.width = "280px";
    const name = all(el, ".name")[0] as HTMLElement;
    const number = all(el, "b")[0] as HTMLElement;
    expect(name.scrollWidth).toBeGreaterThan(name.clientWidth);
    expect(name.title).toContain("A very long name");
    expect(number.scrollWidth).toBeLessThanOrEqual(number.clientWidth);
    expect(el.scrollWidth).toBeLessThanOrEqual(280);
  });
});
