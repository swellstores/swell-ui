/** Which value of a host's record to take: a field's name, with dots for one inside, such as `customer.name`, or a function of the record. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a host's records have a type of their own
export type Field = string | ((record: any) => unknown);

/** The value `field` names in `record`. A field with dots in its own name, as `customer.name` of a flat record, comes first. */
export function read(record: unknown, field: Field): unknown {
  if (typeof field === "function") return field(record);
  const inside = (value: unknown, name: string) =>
    (value as Record<string, unknown> | null | undefined)?.[name];
  return inside(record, field) ?? field.split(".").reduce(inside, record);
}

/** The fields a host names in the attributes of `element`, such as `category`, or gives as functions, which an attribute can't hold. */
export function fieldsOf(element: Element) {
  const functions = new Map<string, Field>();
  return {
    get: (name: string): Field =>
      functions.get(name) ?? element.getAttribute(name) ?? "",
    set(name: string, field: Field | null | undefined): void {
      if (typeof field === "function") {
        // First, as a change of the attribute forgets the function.
        element.removeAttribute(name);
        functions.set(name, field);
        return;
      }
      functions.delete(name);
      if (field) element.setAttribute(name, field);
      else element.removeAttribute(name);
    },
    /** The attribute changed, so it counts and not a function set before. */
    forget: (name: string): void => void functions.delete(name),
  };
}
