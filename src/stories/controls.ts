interface ArgType {
  control?: unknown;
  [key: string]: unknown;
}

/**
 * The arg types of a story with controls only on the args it declares: a story renders those, so the others,
 * such as slots, events and attributes it leaves out, stay in the table without a control that would change nothing.
 * It runs before Storybook infers controls, which leaves `control: false` alone.
 */
export function declaredControls<T extends Record<string, ArgType>>({
  argTypes,
  initialArgs,
}: {
  argTypes: T;
  initialArgs: Record<string, unknown>;
}): T {
  return Object.fromEntries(
    Object.entries(argTypes).map(([name, argType]) => [
      name,
      name in initialArgs ? argType : { ...argType, control: false },
    ]),
  ) as T;
}
