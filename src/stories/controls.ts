interface ArgType {
  control?: unknown;
  table?: { category?: string; disable?: boolean; [key: string]: unknown };
  [key: string]: unknown;
}

/** Categories the reference of a Docs page lists from the manifest, where a slot and a part of the same name stay apart; events reach it only, see `publicManifest`. */
const IN_REFERENCE = new Set(["slots", "css shadow parts"]);

/**
 * The arg types of a story with controls only on the args it declares, since a story renders only those.
 * Other attributes stay in the table without a control; other slots and parts leave the table for the reference.
 * It runs before Storybook infers controls, which keeps `control.disable`.
 */
export function declaredControls<T extends Record<string, ArgType>>({
  argTypes,
  initialArgs,
}: {
  argTypes: T;
  initialArgs: Record<string, unknown>;
}): T {
  return Object.fromEntries(
    Object.entries(argTypes).map(([name, argType]) => {
      if (name in initialArgs) return [name, argType];
      if (IN_REFERENCE.has(argType.table?.category ?? ""))
        return [
          name,
          { ...argType, table: { ...argType.table, disable: true } },
        ];
      return [name, { ...argType, control: { disable: true } }];
    }),
  ) as T;
}
