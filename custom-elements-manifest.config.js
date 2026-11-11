export default {
  globs: ["src/components/**/*.ts", "src/runtime/text-field.ts"],
  exclude: [
    "**/*.test.ts",
    "**/*.test-d.ts",
    "**/*.stories.ts",
    "src/components/*/index.ts",
    "src/components/elements.ts",
  ],
  outdir: ".",
  plugins: [
    {
      // The analyzer reads `root.innerHTML = …` on a text field's shadow root as a field of the element.
      name: "drop-shadow-root-writes",
      packageLinkPhase({ customElementsManifest }) {
        for (const module of customElementsManifest.modules)
          for (const declaration of module.declarations ?? [])
            declaration.members = declaration.members?.filter(
              (member) => member.name !== "innerHTML",
            );
      },
    },
  ],
};
