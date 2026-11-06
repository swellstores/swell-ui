import { readdirSync } from "node:fs";
import path from "node:path";

/** Token files on disk, relative to the root: `tokens/*.json` and every component's `tokens*.json`. */
export function tokenFilesOnDisk(root: string): string[] {
  const global = readdirSync(path.join(root, "tokens"))
    .filter((file) => file.endsWith(".json"))
    .map((file) => `tokens/${file}`);
  const components = readdirSync(path.join(root, "src/components"), {
    recursive: true,
    encoding: "utf8",
  })
    .filter((file) => /(^|\/)tokens(\.dark)?\.json$/.test(file))
    .map((file) => `src/components/${file}`);
  return [...global, ...components].sort();
}
