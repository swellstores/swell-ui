/**
 * Every element of every module, by tag: the build turns each file into a chunk of its own and this map into the file names of those chunks.
 * `src/components/<module>/<name>/<file>.ts` defines `swell-<file>` (AGENTS.md → Project structure), so a new module joins with no change here.
 */
const FILES = import.meta.glob([
  "./*/*/*.ts",
  "!./**/*.test.ts",
  "!./**/*.test-d.ts",
  "!./**/*.stories.ts",
]);

export const ELEMENTS: Record<string, () => Promise<unknown>> =
  Object.fromEntries(
    Object.entries(FILES).map(([file, load]) => [
      `swell-${file.slice(file.lastIndexOf("/") + 1, -".ts".length)}`,
      load,
    ]),
  );
