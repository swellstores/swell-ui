import { html, render } from "lit";
import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import "../../.storybook/preview.css";
import { example, grid, section, stack } from "./sections.ts";

afterEach(() => document.body.replaceChildren());

describe("story sections", () => {
  it("renders a titled section with a note and captioned examples", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    render(
      section(
        "Sizes",
        grid(
          example("Small", html`<span>a</span>`),
          example("Large", html`<span>b</span>`),
        ),
        "Every size takes the control's height.",
      ),
      host,
    );
    await expect
      .element(page.getByRole("heading", { level: 2, name: "Sizes" }))
      .toBeInTheDocument();
    expect(
      [...host.querySelectorAll("figcaption")].map(
        (caption) => caption.textContent,
      ),
    ).toEqual(["Small", "Large"]);
    expect(host.textContent).toContain(
      "Every size takes the control's height.",
    );
  });

  it("puts the captions of one row on one line, under the tallest example", () => {
    const host = document.createElement("div");
    document.body.append(host);
    render(
      grid(
        example("Short", html`<div style="height: 20px"></div>`),
        example("Tall", html`<div style="height: 60px"></div>`),
      ),
      host,
    );
    const [short, tall] = [...host.querySelectorAll("figcaption")].map(
      (caption) => caption.getBoundingClientRect().top,
    );
    expect(short).toBe(tall);
  });

  it("lays every text field out in even columns", () => {
    const host = document.createElement("div");
    host.style.width = "640px";
    document.body.append(host);
    render(
      grid(
        example("A", html`<swell-lookup></swell-lookup>`),
        example("B", html`<swell-textarea></swell-textarea>`),
      ),
      host,
    );
    expect(getComputedStyle(host.firstElementChild as Element).display).toBe(
      "grid",
    );
  });

  it("stacks examples that change their height one under another", () => {
    const host = document.createElement("div");
    host.style.width = "640px";
    document.body.append(host);
    render(
      stack(
        example("Closed", html`<div style="height: 20px"></div>`),
        example("Open", html`<div style="height: 60px"></div>`),
      ),
      host,
    );
    const [first, second] = [...host.querySelectorAll("figure")].map((figure) =>
      figure.getBoundingClientRect(),
    );
    expect(second?.top).toBeGreaterThan(first?.bottom ?? Infinity);
    expect(first?.height).toBeLessThan(second?.height ?? 0);
  });
});
