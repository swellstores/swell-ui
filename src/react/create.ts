import {
  createElement,
  forwardRef,
  useCallback,
  useLayoutEffect,
  useRef,
  type ForwardRefExoticComponent,
  type RefAttributes,
} from "react";

type Props = Record<string, unknown>;

/** The properties that stay as they are when their prop goes, as a native input keeps its value: those the user changes, and those that hold a text of a field, a button or a tab. */
const KEPT = ["value", "month", "sort", "name", "type", "label"];

/** An attribute's text: a string as it is, a number or a boolean as written. */
const text = (value: unknown) =>
  typeof value === "string" ? value : JSON.stringify(value);

/**
 * A React component for a custom element, for every React version from 16.8: it sets the element's writable `properties` on it,
 * writes every other prop as an attribute, and listens to the element's events through the props `events` names, such as `{ onToggle: "toggle" }`.
 */
export function createComponent(
  tag: string,
  events: Record<string, string>,
  properties: readonly string[],
): ForwardRefExoticComponent<Props & RefAttributes<HTMLElement>> {
  const own = new Set(properties);

  const component = forwardRef<HTMLElement, Props>((props, forwarded) => {
    const node = useRef<HTMLElement | null>(null);
    const handlers = useRef<Props>({});
    const previous = useRef<Props>({});
    const previousWritten = useRef<Props>({});
    const latest: Props = {};
    const attributes: Props = {};
    const values: Props = {};
    const written: Props = {};
    const member = customElements.get(tag)?.prototype as object | undefined;
    for (const [name, value] of Object.entries(props)) {
      // Children are React's to render: as a property, a boolean child would throw on the element's read-only `children`.
      if (name === "children") attributes[name] = value;
      else if (name in events) latest[name] = value;
      // React 19 assigns any member of the element as a property, which throws for a getter such as `form`, so the component writes it as an attribute itself.
      else if (
        !own.has(name) &&
        member &&
        name in member &&
        !(name in HTMLElement.prototype)
      )
        written[name] = value;
      // React before 19 writes a boolean as text, which still sets a boolean attribute, so `hidden` and `inert` are set as properties too.
      else if (
        own.has(name) ||
        (typeof value === "boolean" && name in HTMLElement.prototype)
      )
        values[name] = value;
      // React before 19 writes className on a custom element under its own name.
      else if (name === "className") attributes.class = value;
      else if (/^(aria|data)-/.test(name))
        attributes[name] = value == null ? value : text(value);
      else if (typeof value === "boolean")
        attributes[name] = value ? "" : undefined;
      else attributes[name] = value;
    }

    // A property is set when it changes, as React sets a native element's, so a change the user made stays until the prop changes.
    useLayoutEffect(() => {
      handlers.current = latest;
      const element = node.current as unknown as Props | null;
      if (!element) return;
      for (const name of new Set([
        ...Object.keys(previous.current),
        ...Object.keys(values),
      ])) {
        const before = previous.current[name];
        const value = values[name];
        if (Object.is(before, value)) continue;
        // A prop that goes turns a boolean off, and has any other property but the kept ones start over.
        if (value !== undefined) element[name] = value;
        else if (typeof before === "boolean") element[name] = false;
        else if (!KEPT.includes(name)) element[name] = undefined;
      }
      previous.current = values;
      const host = node.current;
      for (const name of new Set([
        ...Object.keys(previousWritten.current),
        ...Object.keys(written),
      ])) {
        const value = written[name];
        if (value == null || value === false) host?.removeAttribute(name);
        else host?.setAttribute(name, value === true ? "" : text(value));
      }
      previousWritten.current = written;
    });

    useLayoutEffect(() => {
      const element = node.current;
      if (!element) return;
      const listeners = Object.entries(events).map(
        ([prop, type]) =>
          [
            type,
            (event: Event) =>
              (
                handlers.current[prop] as ((event: Event) => void) | undefined
              )?.(event),
          ] as const,
      );
      for (const [type, listener] of listeners)
        element.addEventListener(type, listener);
      return () => {
        for (const [type, listener] of listeners)
          element.removeEventListener(type, listener);
      };
    }, []);

    const ref = useCallback(
      (element: HTMLElement | null) => {
        node.current = element;
        if (typeof forwarded !== "function") {
          if (forwarded) forwarded.current = element;
          return undefined;
        }
        const cleanup: unknown = forwarded(element);
        // React 19 calls the cleanup a ref returns instead of calling the ref with null.
        return typeof cleanup === "function"
          ? () => {
              node.current = null;
              (cleanup as () => void)();
            }
          : undefined;
      },
      [forwarded],
    );

    return createElement(tag, { ...attributes, ref });
  });
  component.displayName = tag;
  return component;
}
