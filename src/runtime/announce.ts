/** How long a fresh region stays empty, so screen readers register it before its message; as in React Aria. */
const REGISTER_MS = 100;
/** How long an announcement stays in the accessibility tree after it is made; as in React Aria. */
const CLEAR_MS = 7000;

/**
 * Has screen readers read `message` out: it goes into a fresh region in `root`, an alert or a status, a moment after the region.
 * The stylesheet of `root` hides the region, `.announcement`. Returns the function that takes it away.
 */
export function announce(
  root: ShadowRoot,
  message: string,
  role: "alert" | "status",
): () => void {
  const region = document.createElement("div");
  region.className = "announcement";
  region.setAttribute("role", role);
  root.append(region);
  const timers = [
    setTimeout(() => {
      region.textContent = message;
    }, REGISTER_MS),
    setTimeout(() => region.remove(), REGISTER_MS + CLEAR_MS),
  ];
  return () => {
    for (const timer of timers) clearTimeout(timer);
    region.remove();
  };
}
