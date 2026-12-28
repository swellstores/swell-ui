/** A member of an element's public API: neither static, private, protected nor a lifecycle callback. */
const isPublic = (member) =>
  !member.static &&
  !member.name.startsWith("#") &&
  member.privacy !== "private" &&
  member.privacy !== "protected" &&
  !member.name.endsWith("Callback") &&
  // The analyzer reads `root.innerHTML = …` on a text field's shadow root, or `box.className = …` on a toast's box, as a field of the element.
  !["innerHTML", "className"].includes(member.name);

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
      // Runs after the analyzer copied inherited members into each element, so the base classes can go.
      name: "public-api-only",
      packageLinkPhase({ customElementsManifest }) {
        for (const module of customElementsManifest.modules) {
          module.declarations = (module.declarations ?? []).filter(
            (declaration) => declaration.tagName,
          );
          const kept = new Set(module.declarations.map(({ name }) => name));
          module.exports = module.exports?.filter(({ declaration }) =>
            kept.has(declaration.name),
          );
          for (const declaration of module.declarations) {
            delete declaration.superclass;
            declaration.members = declaration.members?.filter(isPublic);
            for (const list of [
              declaration.members,
              declaration.attributes,
              declaration.events,
            ])
              for (const item of list ?? []) delete item.inheritedFrom;
          }
        }
        customElementsManifest.modules = customElementsManifest.modules.filter(
          (module) => module.declarations.length,
        );
      },
    },
  ],
};
