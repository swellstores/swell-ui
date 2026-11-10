import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Points a declaration's relative imports at `.js`, which every TypeScript setting resolves to the declaration beside it. */
export const jsSpecifiers = (declaration: string) =>
  declaration.replace(/(["'])(\.{1,2}\/[^"']+)\.ts\1/g, "$1$2.js$1");

/** Rewrites every declaration under `dir`. */
export function rewriteDeclarations(dir: string) {
  for (const file of readdirSync(dir, { recursive: true, encoding: "utf8" })) {
    if (!file.endsWith(".d.ts")) continue;
    const target = path.join(dir, file);
    writeFileSync(target, jsSpecifiers(readFileSync(target, "utf8")));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  rewriteDeclarations(process.argv[2] ?? "dist/types");
