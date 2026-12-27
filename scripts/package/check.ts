import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build, type Rolldown } from "vite";
import { entryDeclarations } from "./types.ts";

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

/** The eager entry and declaration in `dist/elements/` of each element in `custom-elements.json` that no packed file matches. */
export function missingElements(
  modules: { path: string; declarations?: { tagName?: string }[] }[],
  files: string[],
): string[] {
  return modules
    .filter((module) => module.declarations?.some((each) => each.tagName))
    .flatMap((module) => {
      const name = path.basename(module.path, ".ts");
      return [`dist/elements/${name}.js`, `dist/elements/${name}.d.ts`];
    })
    .filter((file) => !files.includes(file));
}

/** The code Vite bundles for a host whose `source` imports the package at `root`, installed by a link as `file:` installs it. */
export async function bundle(root: string, source: string): Promise<string> {
  const host = mkdtempSync(path.join(tmpdir(), "swell-ui-host-"));
  try {
    mkdirSync(path.join(host, "node_modules/@swell"), { recursive: true });
    symlinkSync(
      path.resolve(root),
      path.join(host, "node_modules/@swell/swell-ui"),
      "dir",
    );
    writeFileSync(path.join(host, "main.js"), source);
    const output = (await build({
      root: host,
      configFile: false,
      logLevel: "silent",
      build: {
        write: false,
        minify: false,
        rolldownOptions: {
          input: path.join(host, "main.js"),
          external: ["react"],
        },
      },
    })) as Rolldown.RolldownOutput;
    return output.output
      .map((file) => (file.type === "chunk" ? file.code : ""))
      .join("\n");
  } finally {
    rmSync(host, { recursive: true, force: true });
  }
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
  const manifest = JSON.parse(readFileSync("custom-elements.json", "utf8")) as {
    modules: { path: string; declarations?: { tagName?: string }[] }[];
  };
  problems.push(
    ...missingElements(
      manifest.modules,
      packed.files.map((file) => file.path),
    ).map((file) => `the package lacks ${file}, an element's eager entry`),
  );
  for (const [field, target] of Object.entries(fields))
    if (!target.startsWith("./"))
      problems.push(
        `package.json ${field} is ${target}, not a path inside the package`,
      );
  if (!/^export\s*\{/m.test(readFileSync("dist/index.js", "utf8")))
    problems.push("dist/index.js is not an ES module");
  const button = await bundle(
    ".",
    'import { SwellButton } from "@swell/swell-ui/react";\nconsole.log(SwellButton);\n',
  );
  if (!button.includes('"swell-button"') || button.includes('"swell-select"'))
    problems.push(
      "a host that imports SwellButton from @swell/swell-ui/react doesn't get the button alone",
    );
  const table = await bundle(
    ".",
    'import { SwellTable } from "@swell/swell-ui/react";\nconsole.log(SwellTable);\n',
  );
  if (!table.includes('"swell-input"'))
    problems.push(
      "a host that imports SwellTable from @swell/swell-ui/react doesn't get the elements in its shadow root",
    );
  const require = createRequire(import.meta.url);
  // An entry for a framework this repository doesn't install, such as vue, stays out of the compile.
  const installed = (file: string) =>
    [...readFileSync(file, "utf8").matchAll(/from\s*["']([^./"'][^"']*)["']/g)]
      .map(([, specifier = ""]) =>
        specifier
          .split("/")
          .slice(0, specifier.startsWith("@") ? 2 : 1)
          .join("/"),
      )
      .every((name) => {
        try {
          require.resolve(`${name}/package.json`);
          return true;
        } catch {
          return false;
        }
      });
  try {
    execFileSync(
      "npx",
      [
        "tsc",
        "--ignoreConfig",
        "--noEmit",
        "--strict",
        "--skipLibCheck",
        "false",
        "--target",
        "esnext",
        "--module",
        "nodenext",
        "--lib",
        "esnext,dom,dom.iterable",
        ...entryDeclarations(".").filter(installed),
      ],
      { encoding: "utf8" },
    );
  } catch (error) {
    problems.push(
      `the package's declarations don't compile:\n${(error as { stdout: string }).stdout}`,
    );
  }
  if (problems.length > 0) {
    console.error(problems.join("\n"));
    process.exit(1);
  }
  console.log(`ok: ${packed.files.length} files, every export present`);
}
