/** How long typed letters keep adding to one search, in ms. */
const SEARCH_TIME = 500;

/**
 * The search by typing in a list, as in a native select: letters typed within a moment, spaces included, form one search for the item whose label starts with them,
 * and one letter typed again cycles through the items that start with it.
 */
export function typeSearch() {
  let search = "";
  let timer: ReturnType<typeof setTimeout> | undefined;
  return {
    /** Whether a key types a letter for the search: a space too while a search goes on, as in "United States". */
    takes: (event: KeyboardEvent): boolean =>
      event.key.length === 1 &&
      (event.key !== " " || search !== "") &&
      !event.altKey &&
      !event.ctrlKey &&
      !event.metaKey,
    /** The item that `letter` leads to, from `from` on. */
    find<Item extends { readonly label: string }>(
      letter: string,
      items: Item[],
      from: Item | undefined,
    ): Item | undefined {
      clearTimeout(timer);
      search += letter.toLowerCase();
      timer = setTimeout(() => (search = ""), SEARCH_TIME);
      const term = [...search].every((each) => each === search[0])
        ? search.charAt(0)
        : search;
      const index = from ? items.indexOf(from) : -1;
      const start = term.length === 1 ? index + 1 : Math.max(index, 0);
      return [...items.slice(start), ...items.slice(0, start)].find((item) =>
        item.label.toLowerCase().startsWith(term),
      );
    },
  };
}
