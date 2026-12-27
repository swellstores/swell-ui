import { SwellChartElement } from "./chart.ts";

/** What a chart says of one of its points. */
export interface Reading {
  name: string;
  values: { key: string; label: string; value: string }[];
}

/**
 * A chart whose points a reader goes through, with the pointer, a finger or the arrow keys, one at a time.
 * Its `.plot` is a slider over the points, so a screen reader hears each one as the keys reach it.
 */
export abstract class SwellPlotElement extends SwellChartElement {
  static override observedAttributes = [
    ...SwellChartElement.observedAttributes,
    "height",
  ];
  static override properties = [...SwellChartElement.properties, "height"];
  /** The height without a `height` attribute, in px. */
  static height = 240;

  protected readonly plot: HTMLElement;
  /** How many points there are. */
  protected count = 0;
  /** The point shown now. */
  protected point: number | undefined;
  /** The point the keys go on from. */
  #last: number | undefined;
  #shown: AbortController | undefined;

  constructor() {
    super();
    const plot = this.find(".plot");
    this.plot = plot;
    const follow = (event: PointerEvent) => {
      if (this.rests(event)) return;
      const point = this.pointAt(event);
      if (point !== this.point) this.#show(point);
    };
    // A finger that scrolls the page down moves nothing here: the browser takes the touch (`touch-action`) and cancels it.
    plot.addEventListener("pointermove", follow);
    plot.addEventListener("click", follow);
    plot.addEventListener("pointercancel", () => this.#show(undefined));
    // What a tap or the keys have shown stays.
    plot.addEventListener("pointerleave", (event) => {
      if (event.pointerType !== "touch" && !plot.matches(":focus-visible"))
        this.#show(undefined);
    });
    plot.addEventListener("focus", () => {
      if (plot.matches(":focus-visible")) this.#show(this.#last ?? this.start);
    });
    plot.addEventListener("blur", () => this.#show(undefined));
    plot.addEventListener("keydown", this.#onKeyDown);
  }

  /** The height in px. */
  get height(): number {
    const height = Number(this.getAttribute("height"));
    return height > 0
      ? height
      : (this.definition as typeof SwellPlotElement).height;
  }

  set height(height: number) {
    this.setAttribute("height", String(height));
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#show(undefined);
  }

  /** The point the keys start from. */
  protected get start(): number {
    return 0;
  }

  /** The point under the pointer. */
  protected abstract pointAt(event: MouseEvent): number | undefined;

  /** What to say of a point. */
  protected abstract reading(point: number): Reading;

  /** Shows `point` in the drawing, or none. */
  protected abstract mark(point: number | undefined): void;

  protected get rtl(): boolean {
    return getComputedStyle(this).direction === "rtl";
  }

  /** Whether a move is only a page drawn or scrolled under a still mouse, which WebKit reports as one: it doesn't take over from the keys. */
  protected rests(event: PointerEvent): boolean {
    return (
      event.type === "pointermove" &&
      event.pointerType === "mouse" &&
      !event.movementX &&
      !event.movementY &&
      this.plot.matches(":focus-visible")
    );
  }

  /** Tells the slider how many points there are, and shows the point again that was shown before the drawing. */
  protected setPoints(count: number): void {
    this.count = count;
    const { plot } = this;
    // Without points the plot keeps the focus it has, but takes no more.
    plot.tabIndex = count ? 0 : -1;
    if (count) {
      plot.setAttribute("role", "slider");
      plot.setAttribute("aria-label", this.accessibleName);
      plot.setAttribute("aria-valuemin", "1");
      plot.setAttribute("aria-valuemax", String(count));
    } else
      for (const { name } of [...plot.attributes])
        if (/^role$|^aria-/.test(name)) plot.removeAttribute(name);
    const within = (point: number | undefined) =>
      point === undefined || !count ? undefined : Math.min(point, count - 1);
    this.#last = within(this.#last);
    if (count) this.#say(this.#last ?? this.start);
    this.#show(within(this.point));
  }

  #say(point: number): void {
    const { plot } = this;
    const { name, values } = this.reading(point);
    plot.setAttribute("aria-valuenow", String(point + 1));
    plot.setAttribute(
      "aria-valuetext",
      `${name}: ${values.map(({ label, value }) => (label ? `${label} ${value}` : value)).join(", ")}`,
    );
  }

  #show(point: number | undefined): void {
    this.point = this.count ? point : undefined;
    this.mark(this.point);
    if (this.point === undefined) {
      this.#shown?.abort();
      this.#shown = undefined;
      return;
    }
    this.#last = this.point;
    this.#say(this.point);
    if (this.#shown) return;
    this.#shown = new AbortController();
    const { signal } = this.#shown;
    // Until the next press elsewhere, or Escape.
    document.addEventListener(
      "pointerdown",
      (event) => {
        if (!event.composedPath().includes(this.plot)) this.#show(undefined);
      },
      { signal, capture: true },
    );
    document.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "Escape") this.#show(undefined);
      },
      { signal },
    );
  }

  #onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || !this.count) return;
    const last = this.count - 1;
    const from = this.point ?? this.#last ?? this.start;
    const page = Math.max(1, Math.round(this.count / 10));
    const forward = this.rtl ? -1 : 1;
    const steps: Record<string, number> = {
      ArrowRight: from + forward,
      ArrowLeft: from - forward,
      ArrowUp: from + 1,
      ArrowDown: from - 1,
      PageUp: from + page,
      PageDown: from - page,
      Home: 0,
      End: last,
    };
    const next = steps[event.key];
    if (next === undefined) return;
    event.preventDefault();
    this.#show(Math.min(Math.max(next, 0), last));
  };
}
