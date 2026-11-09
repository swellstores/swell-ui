import { describe, expect, it } from "vitest";
import repository from "../../custom-elements.json";
import { publicManifest } from "./manifest.ts";

const manifest = {
  schemaVersion: "1.0.0",
  modules: [
    {
      kind: "javascript-module",
      path: "src/components/core/button/button.ts",
      declarations: [
        {
          kind: "class",
          name: "SwellButton",
          tagName: "swell-button",
          attributes: [{ name: "disabled" }],
          members: [
            { kind: "field", name: "disabled" },
            { kind: "field", name: "type" },
            { kind: "field", name: "group", static: true },
            { kind: "field", name: "#formDisabled", privacy: "private" },
            { kind: "field", name: "internals", privacy: "protected" },
            { kind: "method", name: "checkValidity" },
            { kind: "method", name: "formDisabledCallback" },
            { kind: "method", name: "connectedCallback" },
          ],
        },
      ],
    },
  ],
};

describe("publicManifest", () => {
  it("keeps only the public instance API of every element", () => {
    const [module] = publicManifest(manifest).modules;
    const members = module?.declarations?.[0]?.members?.map(
      (member) => member.name,
    );
    expect(members).toEqual(["disabled", "type", "checkValidity"]);
    expect(module?.declarations?.[0]?.attributes).toEqual([
      { name: "disabled" },
    ]);
  });
});

describe("custom-elements.json", () => {
  it("lists no innerHTML field: a shadow root's innerHTML is not a member of the element", () => {
    const { modules } = repository as {
      modules: { declarations?: { members?: { name: string }[] }[] }[];
    };
    const members = modules.flatMap((module) =>
      (module.declarations ?? []).flatMap(
        (declaration) => declaration.members ?? [],
      ),
    );
    expect(members.map((member) => member.name)).not.toContain("innerHTML");
  });
});
