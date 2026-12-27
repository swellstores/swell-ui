import { afterEach, describe, expect, it } from "vitest";
import { mount } from "../testing/probe.ts";
import { languageOf } from "./language.ts";

afterEach(() => document.body.replaceChildren());

describe("languageOf", () => {
  it("is the nearest lang, also outside the shadow roots around the element", () => {
    const host = mount('<div lang="de-at"><p></p></div>').querySelector("p");
    const inner = document.createElement("span");
    host?.attachShadow({ mode: "open" }).append(inner);
    expect(languageOf(inner)).toBe("de-AT");
  });

  it("is the browser's own without a lang, or with one Intl doesn't know", () => {
    const own = document.documentElement.getAttribute("lang");
    document.documentElement.removeAttribute("lang");
    expect(languageOf(mount("<p></p>"))).toBeUndefined();
    expect(languageOf(mount('<p lang="not a language"></p>'))).toBeUndefined();
    if (own !== null) document.documentElement.lang = own;
  });
});
