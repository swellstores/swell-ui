interface Member {
  kind: string;
  name: string;
  static?: boolean;
  privacy?: string;
}

interface Declaration {
  members?: Member[];
  [key: string]: unknown;
}

interface Manifest {
  modules: { declarations?: Declaration[]; [key: string]: unknown }[];
  [key: string]: unknown;
}

/** Whether a member belongs to an element's public API: an instance field or method that is neither private, protected nor a lifecycle callback. */
const isPublic = (member: Member) =>
  !member.static &&
  !member.name.startsWith("#") &&
  member.privacy !== "private" &&
  member.privacy !== "protected" &&
  !member.name.endsWith("Callback");

/** The manifest with only the public API of every element, for the Docs pages. */
export function publicManifest<T extends Manifest>(manifest: T): T {
  return {
    ...manifest,
    modules: manifest.modules.map((module) => ({
      ...module,
      declarations: module.declarations?.map((declaration) => ({
        ...declaration,
        members: declaration.members?.filter(isPublic),
      })),
    })),
  };
}
