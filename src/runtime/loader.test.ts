import { afterEach, describe, expect, it, vi } from "vitest";
import { createLoader, servedByPlatform } from "./loader.ts";

let count = 0;
/** A fresh tag for each test, so the custom element registry never holds it before. */
const tag = (): `swell-${string}` => `swell-test-${++count}`;

/** A chunk that defines `name`, and counts its imports. */
function chunk(name: string) {
  const load = vi.fn(() => {
    customElements.define(name, class extends HTMLElement {});
    return Promise.resolve();
  });
  return load;
}

const failing = () => Promise.reject(new Error("404"));

/** Waits for the mutation observer and the chunk imports it starts. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe("the element loader", () => {
  it("loads the chunk of a tag already in the document when it starts", async () => {
    const name = tag();
    const load = chunk(name);
    document.body.append(document.createElement(name));
    await createLoader({ [name]: load }).load(document);
    expect(customElements.get(name)).toBeDefined();
    expect(load).toHaveBeenCalledOnce();
  });

  it("loads the chunk of a tag added after it starts, once", async () => {
    const name = tag();
    const load = chunk(name);
    const loader = createLoader({ [name]: load });
    await loader.load(document);
    document.body.append(document.createElement(name));
    document.body.append(document.createElement(name));
    await settle();
    await loader.ready([name]);
    expect(load).toHaveBeenCalledOnce();
  });

  it("finds a tag inside an added subtree", async () => {
    const name = tag();
    const loader = createLoader({ [name]: chunk(name) });
    await loader.load(document);
    document.body.insertAdjacentHTML(
      "beforeend",
      `<div><p><${name}></${name}></p></div>`,
    );
    await settle();
    await loader.ready([name]);
    expect(document.querySelector(name)?.matches(":defined")).toBe(true);
  });

  it("scans and observes a shadow root it is given", async () => {
    const [early, late] = [tag(), tag()];
    const loader = createLoader({ [early]: chunk(early), [late]: chunk(late) });
    await loader.load(document);
    const host = document.createElement("div");
    document.body.append(host);
    const root = host.attachShadow({ mode: "open" });
    root.append(document.createElement(early));
    await loader.load(root);
    expect(customElements.get(early)).toBeDefined();
    root.append(document.createElement(late));
    await settle();
    expect(customElements.get(late)).toBeDefined();
  });

  it("loads a list of tags and resolves once they are defined", async () => {
    const [first, second] = [tag(), tag()];
    const loader = createLoader({
      [first]: chunk(first),
      [second]: chunk(second),
    });
    await loader.load([first, second]);
    expect(customElements.get(first)).toBeDefined();
    expect(customElements.get(second)).toBeDefined();
  });

  it("rejects a tag it has no chunk for", async () => {
    await expect(createLoader({}).load(["swell-nothing"])).rejects.toThrow(
      "<swell-nothing>",
    );
  });

  it("resolves ready() when the kit's tags in the document are defined", async () => {
    const name = tag();
    let finish = () => {};
    const loader = createLoader({
      [name]: () =>
        new Promise<void>((resolve) => {
          finish = () => {
            customElements.define(name, class extends HTMLElement {});
            resolve();
          };
        }),
    });
    document.body.append(document.createElement(name));
    void loader.load(document);
    let ready = false;
    const done = loader.ready().then(() => (ready = true));
    await settle();
    expect(ready).toBe(false);
    finish();
    await done;
    expect(customElements.get(name)).toBeDefined();
  });

  it("hides a kit element until it is defined, and keeps an area's content", async () => {
    const name = tag();
    let finish = () => {};
    const loader = createLoader({
      [name]: () =>
        new Promise<void>((resolve) => {
          finish = () => {
            customElements.define(name, class extends HTMLElement {});
            resolve();
          };
        }),
      "swell-ui": () => new Promise(() => {}),
    });
    const element = document.createElement(name);
    const area = document.createElement("swell-ui");
    document.body.append(element, area);
    void loader.load(document);
    expect(getComputedStyle(element).visibility).toBe("hidden");
    expect(getComputedStyle(area).visibility).toBe("visible");
    finish();
    await loader.ready([name]);
    expect(getComputedStyle(element).visibility).toBe("visible");
  });

  it("reads a fresh module map once when chunks fail, and loads them from it", async () => {
    const [first, second] = [tag(), tag()];
    // The fresh module map has the chunks the page's one lacks.
    const fresh = createLoader({
      [first]: chunk(first),
      [second]: chunk(second),
    });
    const refresh = vi.fn(() => Promise.resolve(fresh));
    const loader = createLoader(
      { [first]: failing, [second]: failing },
      { refresh },
    );
    await loader.load([first, second]);
    expect(refresh).toHaveBeenCalledOnce();
    expect(customElements.get(first)).toBeDefined();
    expect(customElements.get(second)).toBeDefined();
  });

  it("reports a chunk that still fails and keeps loading the others", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const [broken, working] = [tag(), tag()];
    const refresh = vi.fn(() =>
      Promise.resolve({ load: () => Promise.reject(new Error("404 again")) }),
    );
    const loader = createLoader(
      { [broken]: failing, [working]: chunk(working) },
      { refresh },
    );
    document.body.append(
      document.createElement(broken),
      document.createElement(working),
    );
    await loader.load(document).catch(() => {});
    await loader.ready([working]);
    await expect(loader.ready([broken])).rejects.toThrow("404 again");
    expect(refresh).toHaveBeenCalledOnce();
    expect(error).toHaveBeenCalledOnce();
    expect(String(error.mock.calls[0]?.[0])).toContain(`<${broken}>`);
    expect(customElements.get(broken)).toBeUndefined();
  });

  it("reports a failing chunk of the page's loader without a fresh module map", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const name = tag();
    const loader = createLoader({ [name]: failing }, {});
    await expect(loader.load([name])).rejects.toThrow("404");
    expect(error).toHaveBeenCalledOnce();
    expect(String(error.mock.calls[0]?.[0])).toContain(`<${name}>`);
  });

  it("leaves a failing chunk of another copy's loader to the page's loader", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const name = tag();
    await expect(
      createLoader({ [name]: failing }).load([name]),
    ).rejects.toThrow("404");
    expect(error).not.toHaveBeenCalled();
  });
});

describe("servedByPlatform", () => {
  it("is true for the entry the platform serves", () => {
    expect(servedByPlatform("https://shop.example/.swell/ui/v1/index.js")).toBe(
      true,
    );
    expect(
      servedByPlatform("https://shop.example/.swell/ui/v2/index.js?1731337200"),
    ).toBe(true);
  });

  it("is false for a host's bundle that holds the kit", () => {
    expect(
      servedByPlatform(
        "https://shop.example/checkout/v2/assets/index-WhDQavRJ.js",
      ),
    ).toBe(false);
    expect(
      servedByPlatform(
        "http://localhost:5173/node_modules/.vite/deps/index.js",
      ),
    ).toBe(false);
    expect(
      servedByPlatform("https://shop.example/.swell/ui/v1/chunks/index.js"),
    ).toBe(false);
  });
});
