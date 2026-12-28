import { afterEach, describe, expect, it, vi } from "vitest";
import {
  configSheet,
  configure,
  getConfig,
  onChange,
  resolveSetting,
  setTheme,
  version,
} from "./config.ts";

const root = () => getComputedStyle(document.documentElement);

afterEach(() => {
  configure({});
  document.documentElement.style.colorScheme = "";
  vi.restoreAllMocks();
});

describe("defaults", () => {
  it("defines the global tokens with no configuration", () => {
    expect(root().getPropertyValue("--swell-color-accent")).toContain(
      "#3a66f5",
    );
    expect(root().getPropertyValue("--swell-control-height").trim()).toBe(
      "48px",
    );
  });

  it("takes colors and shadows where the document can't check them, as in jsdom", () => {
    vi.stubGlobal("CSS", { escape: CSS.escape });
    try {
      configure({
        color: { accent: "#123456" },
        components: { switch: { shadow: "0 1px 2px" } },
      });
    } finally {
      vi.unstubAllGlobals();
    }
    expect(root().getPropertyValue("--swell-color-accent")).toContain(
      "#123456",
    );
    expect(root().getPropertyValue("--swell-switch-shadow")).toBe("0 1px 2px");
  });

  it("takes the prototype's durations", () => {
    const duration = (name: string) =>
      root().getPropertyValue(`--swell-motion-duration-${name}`).trim();
    expect([duration("fast"), duration("base"), duration("slow")]).toEqual([
      "200ms",
      "250ms",
      "450ms",
    ]);
  });

  it("lists Inter right after the system fonts of Apple devices", () => {
    const families = root()
      .getPropertyValue("--swell-font-family")
      .split(",")
      .map((family) => family.trim().replace(/"/g, ""));
    expect(families.indexOf("Inter")).toBe(
      families.indexOf("BlinkMacSystemFont") + 1,
    );
    expect(families).not.toContain("Helvetica Neue");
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

  it("applies the radio tokens and settings", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const radio = {
      border: { radius: "12px" },
      appearance: "outline",
      indicator: { position: "end" },
    } as const;
    configure({ components: { radio } });
    expect(root().getPropertyValue("--swell-radio-border-radius").trim()).toBe(
      "12px",
    );
    expect(resolveSetting("radio", "appearance")).toBe("outline");
    expect(resolveSetting("radio.indicator", "position")).toBe("end");
    expect(getConfig().components?.radio).toEqual(radio);
    expect(warn).not.toHaveBeenCalled();
  });

  it("applies the overlay tokens", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    configure({
      overlay: { color: { background: "#fafafa" }, border: { radius: "4px" } },
    });
    expect(
      root().getPropertyValue("--swell-overlay-color-background"),
    ).toContain("#fafafa");
    expect(
      root().getPropertyValue("--swell-overlay-border-radius").trim(),
    ).toBe("4px");
    expect(warn).not.toHaveBeenCalled();
  });

  it.each([
    "none",
    "0 1px 3px rgba(0, 0, 0, 0.1)",
    "0 1px 2px, 0 4px 8px",
    "inset 0 1px 2px",
    "red",
  ])(
    "takes a shadow as one layer of geometry, so it reports %j and keeps the default",
    (shadow) => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      configure({ overlay: { shadow: "0 4px 8px -4px" } });
      expect(root().getPropertyValue("--swell-overlay-shadow").trim()).toBe(
        "0 4px 8px -4px",
      );
      expect(warn).not.toHaveBeenCalled();
      configure({ overlay: { shadow } });
      expect(warn).toHaveBeenCalledTimes(1);
      expect(String(warn.mock.calls[0]?.[0])).toContain("overlay.shadow");
      expect(root().getPropertyValue("--swell-overlay-shadow").trim()).toBe(
        "0px 20px 40px -18px",
      );
    },
  );

  it("writes a zero length or duration with its unit, so calc() keeps working", () => {
    configure({
      border: { width: "0" },
      field: { ring: { width: "0.0" } },
      motion: { duration: { slow: "0" } },
    });
    expect(root().getPropertyValue("--swell-border-width").trim()).toBe("0px");
    expect(root().getPropertyValue("--swell-field-ring-width").trim()).toBe(
      "0px",
    );
    expect(root().getPropertyValue("--swell-motion-duration-slow").trim()).toBe(
      "0ms",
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

describe("configure with no configuration", () => {
  it.each([undefined, null])("restores the defaults with %s", (value) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    configure({ color: { accent: "#0a7c4a" } });
    configure(value);
    expect(warn).not.toHaveBeenCalled();
    expect(root().getPropertyValue("--swell-color-accent")).toContain(
      "#3a66f5",
    );
    expect(getConfig()).toEqual({ theme: "light" });
  });

  it.each(["dark", 1, ["#0a7c4a"]])(
    "warns about %j and restores the defaults",
    (value) => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      configure({ color: { accent: "#0a7c4a" } });
      configure(value as never);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(String(warn.mock.calls[0]?.[0])).toContain("not an object");
      expect(root().getPropertyValue("--swell-color-accent")).toContain(
        "#3a66f5",
      );
    },
  );
});

describe("theme", () => {
  it("leaves color-scheme to the page by default", () => {
    expect(root().colorScheme).toBe("normal");
    document.documentElement.style.colorScheme = "dark";
    expect(root().colorScheme).toBe("dark");
  });

  it("takes the theme from the configuration and from setTheme", () => {
    configure({ theme: "dark" });
    expect(root().colorScheme).toBe("dark");
    setTheme("system");
    expect(root().colorScheme).toBe("light dark");
    configure({});
    expect(root().colorScheme).toBe("normal");
  });

  it("keeps the values it accepted when the host changes its objects later", () => {
    const accent = { light: "#0a7c4a", dark: "#3ecf8e" };
    const family = ["Inter"];
    configure({ color: { accent }, font: { family } });
    accent.light = "#ff0000";
    family.push("Comic Sans MS");
    setTheme("dark");
    try {
      configure({ color: { accent: "#123456" } }, "summary");
      const css = [...configSheet.cssRules].map((rule) => rule.cssText).join();
      expect(css).toContain("#0a7c4a");
      expect(css).not.toContain("#ff0000");
      expect(css).not.toContain("Comic");
    } finally {
      configure(undefined, "summary");
    }
  });

  it("ignores an unknown theme", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    setTheme("auto" as never);
    expect(root().colorScheme).toBe("normal");
  });
});

describe("getConfig", () => {
  it("returns a copy of the configuration with its theme", () => {
    const config = { color: { accent: "#0a7c4a" }, theme: "dark" as const };
    configure(config);
    const copy = getConfig();
    expect(copy).toEqual(config);
    (copy.color as { accent: string }).accent = "#000000";
    expect(getConfig()).toEqual(config);
  });

  it("returns only the values it applied", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    configure({
      color: {
        accent: () => "#0a7c4a",
        danger: "#cc0000",
        background: { light: "#ffffff", dark: "#000000", note: () => 1 },
      },
      components: { button: { colour: {} } },
    } as never);
    expect(getConfig()).toEqual({
      color: {
        danger: "#cc0000",
        background: { light: "#ffffff", dark: "#000000" },
      },
      theme: "light",
    });
  });

  it("reports the page's theme when the host set none", () => {
    expect(getConfig().theme).toBe("light");
    document.documentElement.style.colorScheme = "dark";
    expect(getConfig().theme).toBe("dark");
    document.documentElement.style.colorScheme = "light dark";
    expect(getConfig().theme).toBe("system");
  });
});

describe("resolveSetting", () => {
  it("returns the kit's default for each node", () => {
    expect(resolveSetting("button", "appearance")).toBe("filled");
    expect(resolveSetting("button.secondary", "appearance")).toBe("outline");
    expect(resolveSetting("field.label", "position")).toBe("floating");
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

  it("runs on an area's configure too", () => {
    const listener = vi.fn();
    const off = onChange(listener);
    configure({ color: { accent: "#112233" } }, "summary");
    configure(null, "summary");
    off();
    expect(listener).toHaveBeenCalledTimes(2);
  });
});

describe("a second copy of the kit on the page", () => {
  type Copy = typeof import("./config.ts");
  /** The runtime loaded once more, as a second copy of the kit loads it: a module of its own. */
  async function second(): Promise<Copy> {
    const path = "./config.ts?second-copy";
    return (await import(/* @vite-ignore */ path)) as Copy;
  }

  it("takes the first copy's configuration, keeps it in force and warns once", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    configure({ color: { accent: "#112233" } });
    const copy = await second();
    expect(warn).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Swell UI"));
    // The second copy's defaults go first, so the first copy's stay in force.
    expect(document.adoptedStyleSheets[0]).toBe(copy.defaultsSheet);
    expect([
      copy.configure,
      copy.setTheme,
      copy.getConfig,
      copy.onChange,
      copy.version,
    ]).toEqual([configure, setTheme, getConfig, onChange, version]);
    expect(root().getPropertyValue("--swell-color-accent").trim()).toBe(
      "#112233",
    );
    copy.configure({ color: { accent: "#445566" } });
    expect(root().getPropertyValue("--swell-color-accent").trim()).toBe(
      "#445566",
    );
    expect(getConfig().color).toEqual({ accent: "#445566" });
    expect(copy.configSheet).toBe(configSheet);
  });
});
