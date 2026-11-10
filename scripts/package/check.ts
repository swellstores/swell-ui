import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

type Exports = string | null | { [condition: string]: Exports };

/** Every file path an `exports` map points to, conditions included. */
function targets(exports: Exports): string[] {
  if (typeof exports === "string") return [exports];
  if (exports === null) return [];
  return Object.values(exports).flatMap(targets);
}

/** The `exports` targets that no packed file matches; a `*` matches any path. */
export function missingTargets(exports: Exports, files: string[]): string[] {
  return targets(exports).filter((target) => {
    const [head = "", tail = ""] = target.replace(/^\.\//, "").split("*");
    return !files.some((file) =>
      target.includes("*")
        ? file.startsWith(head) && file.endsWith(tail)
        : file === head,
    );
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pkg = JSON.parse(readFileSync("package.json", "utf8")) as {
    exports: Exports;
    types: string;
    "web-types": string;
  };
  const [packed] = JSON.parse(
    execFileSync("npm", ["pack", "--dry-run", "--json", "--ignore-scripts"], {
      encoding: "utf8",
    }),
  ) as [{ files: { path: string }[] }];
  const fields = { types: pkg.types, "web-types": pkg["web-types"] };
  const problems = missingTargets(
    { ...fields, exports: pkg.exports },
    packed.files.map((file) => file.path),
  ).map((target) => `package.json names ${target}, which the package lacks`);
  for (const [field, target] of Object.entries(fields))
    if (!target.startsWith("./"))
      problems.push(
        `package.json ${field} is ${target}, not a path inside the package`,
      );
  if (!/^export\s*\{/m.test(readFileSync("dist/index.js", "utf8")))
    problems.push("dist/index.js is not an ES module");
  if (problems.length > 0) {
    console.error(problems.join("\n"));
    process.exit(1);
  }
  console.log(`ok: ${packed.files.length} files, every export present`);
}
