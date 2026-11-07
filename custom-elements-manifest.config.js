export default {
  globs: ["src/components/**/*.ts", "src/runtime/text-field.ts"],
  exclude: [
    "**/*.test.ts",
    "**/*.test-d.ts",
    "**/*.stories.ts",
    "src/components/*/index.ts",
  ],
  outdir: ".",
};
