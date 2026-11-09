import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { cssVar } from "../../src/runtime/css.ts";
import { loadContract } from "./contract.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const contract = loadContract(root);
const byCss = new Map(
  [...contract.tokens.values()].map((token) => [cssVar(token.name), token]),
);

/** The skeleton card reads the option card's padding and radius, so it matches the option it stands in for. */
const ALLOWED = new Set([
  "skeleton → radio.padding",
  "skeleton → radio.border.radius",
]);

const stylesheets = readdirSync(path.join(root, "src/components"), {
  recursive: true,
  encoding: "utf8",
}).filter((file) => file.endsWith(".css"));

describe("component stylesheets", () => {
  it.each(stylesheets)(
    "%s reads its own tokens and the foundations",
    (file) => {
      const component = path.basename(path.dirname(file));
      const css = readFileSync(path.join(root, "src/components", file), "utf8");
      const foreign = [...css.matchAll(/var\(\s*(--swell-[a-z0-9-]+)/g)]
        .map(([, name]) => byCss.get(name as string))
        .filter(
          (token) => token?.layer === "components" && token.group !== component,
        )
        .map((token) => `${component} → ${token?.name}`)
        .filter((read) => !ALLOWED.has(read));
      expect(foreign).toEqual([]);
    },
  );
});
