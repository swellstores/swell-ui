import {
  createElement,
  forwardRef,
  useCallback,
  useLayoutEffect,
  useRef,
  type ForwardRefExoticComponent,
  type Ref,
  type RefAttributes,
} from "react";

type Props = Record<string, unknown>;

/**
 * A React component for a custom element, for every React version from 16.8: it sets the element's own properties on it,
 * writes every other prop as an attribute, and listens to the element's events through the props `events` names, such as `{ onToggle: "toggle" }`.
 * The element must be defined before the component renders.
 */
export function createComponent(
  tag: string,
  events: Record<string, string>,
): ForwardRefExoticComponent<Props & RefAttributes<HTMLElement>> {
  const own = (name: string) => {
    const element = customElements.get(tag);
    return (
      element !== undefined &&
      name in element.prototype &&
      !(name in HTMLElement.prototype)
    );
  };

  const component = forwardRef<HTMLElement, Props>((props, forwarded) => {
    const node = useRef<HTMLElement | null>(null);
    const handlers = useRef<Props>({});
    const previous = useRef<Props>({});
    const attributes: Props = {};
    const properties: Props = {};
    handlers.current = {};
    for (const [name, value] of Object.entries(props)) {
      if (name in events) handlers.current[name] = value;
      else if (own(name)) properties[name] = value;
      // React before 19 writes `false` as the text "false", which still sets a boolean attribute.
      else if (typeof value === "boolean")
        attributes[name] = value ? "" : undefined;
      else attributes[name] = value;
    }

    // A property is set when it changes, as React sets a native element's, so a change the user made stays until the prop changes.
    useLayoutEffect(() => {
      const element = node.current as unknown as Props | null;
      if (!element) return;
      for (const name of new Set([
        ...Object.keys(previous.current),
        ...Object.keys(properties),
      ]))
        if (!Object.is(previous.current[name], properties[name]))
          element[name] = properties[name];
      previous.current = properties;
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
        setRef(forwarded, element);
      },
      [forwarded],
    );

    return createElement(tag, { ...attributes, ref });
  });
  component.displayName = tag;
  return component;
}

function setRef<T>(ref: Ref<T> | undefined, value: T | null) {
  if (typeof ref === "function") ref(value);
  else if (ref) (ref as { current: T | null }).current = value;
}
