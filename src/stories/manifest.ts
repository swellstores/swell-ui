interface Manifest {
  modules: {
    declarations?: Record<string, unknown>[];
    [key: string]: unknown;
  }[];
  [key: string]: unknown;
}

/**
 * The manifest without events, for Storybook's controls.
 * Events stay in the reference, which reads the whole manifest: Storybook keys an event's entry by its name, over an attribute of the same name, such as the disclosure's `toggle`.
 */
export function withoutEvents<T extends Manifest>(manifest: T): T {
  return {
    ...manifest,
    modules: manifest.modules.map((module) => ({
      ...module,
      declarations: module.declarations?.map((declaration) => ({
        ...declaration,
        events: undefined,
      })),
    })),
  };
}
