/**
 * Links a group element with its child elements, such as a radio group with its options:
 * a child reaches its group's link through its parent, and the group applies its state to each child.
 * The child's class passes its private way of taking the state to `receive` from a static block.
 */
export function groupLink<Link, Child extends Element, State>() {
  const links = new WeakMap<Element, Link>();
  let apply!: (child: Child, state: State) => void;
  return {
    /** Registers `group`, so the children among its children can reach it. */
    link(group: Element, link: Link): void {
      links.set(group, link);
    },
    /** The group of a child: its parent, when the parent is linked. */
    groupOf(child: Element): Element | undefined {
      const parent = child.parentElement;
      return parent && links.has(parent) ? parent : undefined;
    },
    /** The link of a child's group, looked up on use, since the group may be defined after the child connected. */
    linkOf(child: Element): Link | undefined {
      const parent = child.parentElement;
      return parent ? links.get(parent) : undefined;
    },
    /** Sets how a child takes its state. */
    receive(fn: (child: Child, state: State) => void): void {
      apply = fn;
    },
    /** Applies the group's state to a child. */
    sync(child: Child, state: State): void {
      apply(child, state);
    },
  };
}
