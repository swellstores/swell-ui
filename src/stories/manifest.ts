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

/**
 * The manifest with only the public members of every element, for Storybook's controls.
 * Events stay in the reference, which reads the whole manifest: Storybook keys an event's entry by its name, over an attribute of the same name, such as the disclosure's `toggle`.
 */
export function publicManifest<T extends Manifest>(manifest: T): T {
  return {
    ...manifest,
    modules: manifest.modules.map((module) => ({
      ...module,
      declarations: module.declarations?.map((declaration) => ({
        ...declaration,
        members: declaration.members?.filter(isPublic),
        events: undefined,
      })),
    })),
  };
}
