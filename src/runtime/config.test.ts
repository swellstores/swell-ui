import { afterEach, describe, expect, it, vi } from "vitest";
import {
  configure,
  getConfig,
  onChange,
  resolveSetting,
  setTheme,
} from "./config.ts";

const root = () => getComputedStyle(document.documentElement);

afterEach(() => {
  configure({});
  setTheme("light");
  vi.restoreAllMocks();
});

describe("defaults", () => {
  it("defines the global tokens with no configuration", () => {
    expect(root().getPropertyValue("--swell-color-accent")).toContain(
      "#3a66f5",
    );
    expect(root().getPropertyValue("--swell-control-height").trim()).toBe(
      "44px",
    );
  });
});

describe("configure", () => {
  it("writes the host's values on the page root", () => {
    configure({ color: { accent: "#0a7c4a" } });
    expect(root().getPropertyValue("--swell-color-accent").trim()).toBe(
      "#0a7c4a",
    );
  });

  it("replaces the previous configuration", () => {
    configure({ color: { accent: "#0a7c4a" } });
    configure({});
    expect(root().getPropertyValue("--swell-color-accent")).toContain(
      "#3a66f5",
    );
  });

  it("reports an unknown key once and keeps the rest", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    configure({
      color: { accent: "#0a7c4a" },
      components: { button: { colour: {} } },
    } as never);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain(
      "components.button.colour",
    );
    expect(root().getPropertyValue("--swell-color-accent").trim()).toBe(
      "#0a7c4a",
    );
  });
});

describe("setTheme", () => {
  it("switches color-scheme on the page root", () => {
    setTheme("dark");
    expect(root().colorScheme).toBe("dark");
    setTheme("light");
    expect(root().colorScheme).toBe("light");
  });
});

describe("getConfig", () => {
  it("returns a copy of the configuration and the theme", () => {
    const config = { color: { accent: "#0a7c4a" } };
    configure(config);
    setTheme("auto");
    const copy = getConfig();
    expect(copy).toEqual({ config, theme: "auto" });
    (copy.config.color as { accent: string }).accent = "#000000";
    expect(getConfig().config).toEqual(config);
  });
});

describe("resolveSetting", () => {
  it("returns the kit's default for each node", () => {
    expect(resolveSetting("button", "appearance")).toBe("filled");
    expect(resolveSetting("button.secondary", "appearance")).toBe("outline");
    expect(resolveSetting("control.field.label", "position")).toBe("above");
  });

  it("returns the host's value, per node", () => {
    configure({ components: { button: { appearance: "plain" } } });
    expect(resolveSetting("button", "appearance")).toBe("plain");
    expect(resolveSetting("button.secondary", "appearance")).toBe("outline");
  });

  it("returns undefined for a node without the setting", () => {
    expect(resolveSetting("button.nope", "appearance")).toBeUndefined();
  });
});

describe("onChange", () => {
  it("runs once per configure and per setTheme until unsubscribed", () => {
    const listener = vi.fn();
    const off = onChange(listener);
    configure({});
    setTheme("dark");
    expect(listener).toHaveBeenCalledTimes(2);
    off();
    configure({});
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
