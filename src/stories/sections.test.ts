import { html, render } from "lit";
import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { example, grid, section } from "./sections.ts";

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
});
