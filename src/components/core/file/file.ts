import { fill } from "../../../runtime/content.ts";
import { defineElement, upgradeProperty } from "../../../runtime/define.ts";
import {
  createDescription,
  describe,
  nameControl,
  type Description,
} from "../../../runtime/description.ts";
import { SwellFieldElement } from "../../../runtime/element.ts";
import { onFormReset } from "../../../runtime/form.ts";
import { languageOf } from "../../../runtime/language.ts";
import styles from "./file.css?inline";

const PASSED = ["name", "accept"];
const FLAGS = ["disabled", "required", "multiple"];
const LABELS = [
  "label",
  "optional",
  "aria-label",
  "choose-label",
  "drop-label",
  "remove-label",
];
const DESCRIPTION = ["hint", "error", "invalid"];

const icon = (paths: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const UPLOAD = icon(
  '<path d="M12 3v12"/><path d="m17 8-5-5-5 5"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>',
);
const PAPER = icon(
  '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>',
);
const CROSS = icon('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>');

/** The side of a drawn image in its own pixels: enough for the largest size at two pixels per CSS pixel. */
const PREVIEW = 112;

let count = 0;

function create<T extends keyof HTMLElementTagNameMap>(
  tag: T,
  name: string,
  html = "",
): HTMLElementTagNameMap[T] {
  const element = document.createElement(tag);
  element.className = `swell-file-${name}`;
  element.innerHTML = html;
  return element;
}

/** The kinds of files an `accept` lists: extensions and MIME types; the browser ignores anything else in it, too. */
const kinds = (accept: string | null) =>
  (accept ?? "")
    .toLowerCase()
    .split(",")
    .map((kind) => kind.trim())
    .filter((kind) => /^\.|\//.test(kind));

/**
 * Whether an `accept` takes a file, which the browser checks only in its own dialog.
 * A system may not know a file's type, or give a CSV the type of a spreadsheet: such a file passes, and the host reads it anyway.
 */
function takes(accept: string | null, { name, type }: File): boolean {
  const listed = kinds(accept);
  const ends = (end: string) => name.toLowerCase().endsWith(end);
  return (
    listed.length === 0 ||
    listed.some((kind) =>
      kind.startsWith(".")
        ? ends(kind)
        : !type ||
          (kind.endsWith("/*")
            ? kind === "*/*" || type.startsWith(kind.slice(0, -1))
            : type === kind || ends(`.${kind.split("/")[1]}`)),
    )
  );
}

/** The kinds an `accept` lists by their short names, such as `.csv` and `image`; one without keeps its MIME type. */
const kindNames = (accept: string | null) =>
  kinds(accept).map(
    (kind) =>
      /^(image|audio|video)\/\*$/.exec(kind)?.[1] ??
      kind.replace(
        /^(?:image\/|text\/(?=csv$)|application\/(?=(?:pdf|json|zip)$))(\w+)$/,
        ".$1",
      ),
  );

/** A size in bytes for people, such as `12 kB`, in the language of the page around `element`. */
function sizeText(bytes: number, element: Element): string {
  const [unit, divisor] =
    bytes < 1e3
      ? ["byte", 1]
      : bytes < 999_500
        ? ["kilobyte", 1e3]
        : bytes < 999_500_000
          ? ["megabyte", 1e6]
          : ["gigabyte", 1e9];
  const value = bytes / divisor;
  return new Intl.NumberFormat(languageOf(element), {
    style: "unit",
    unit,
    unitDisplay: unit === "byte" ? "long" : "short",
    maximumFractionDigits: value < 9.95 ? 1 : 0,
  }).format(value);
}

const same = (some: File[], others: File[]) =>
  some.length === others.length &&
  some.every((file, index) => file === others[index]);

let drawing: Promise<void> = Promise.resolve();

/**
 * Draws the middle of an image into `place`. A canvas needs no URL, which a page's policy may block;
 * images are read one after another, since a photo takes tens of megabytes while it is drawn. One the browser can't read leaves the icon.
 */
function preview(file: File, place: HTMLElement) {
  drawing = drawing.then(async () => {
    if (!place.isConnected) return;
    try {
      const image = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = PREVIEW;
      const context = canvas.getContext("2d") as CanvasRenderingContext2D;
      const side = Math.min(image.width, image.height);
      context.imageSmoothingQuality = "high";
      context.drawImage(
        image,
        (image.width - side) / 2,
        (image.height - side) / 2,
        side,
        side,
        0,
        0,
        PREVIEW,
        PREVIEW,
      );
      image.close();
      place.replaceChildren(canvas);
    } catch {
      return;
    }
  });
}

/**
 * A file field: an area that opens the browser's file dialog when it is pressed and takes files dropped on it, with its label, hint and error, rendered into light DOM.
 * It shows each picked file with its size and a remove button, and an image small. The files are sent with the form, or read from `files`.
 * It takes one file, and another one takes its place; with `multiple`, each pick adds to the files. A file of a kind that `accept` doesn't list is refused, and the field says so.
 *
 * @tag swell-file
 * @attr {string} label - The label above the field. Without it, the field takes its name from its own `aria-label`.
 * @attr {string} optional - A marker after the label, such as `(optional)`, in the host's language; it joins the field's name.
 * @attr {string} hint - Help text under the field, such as what the file holds.
 * @attr {string} error - The error shown while the field is invalid.
 * @attr {boolean} invalid - Marks the field invalid and shows the error.
 * @attr {string} name - The name sent with the form.
 * @attr {string} accept - The kinds of files it takes, as on a native input: extensions and MIME types, such as `.csv,.xlsx` or `image/*`. Check the content of a file yourself.
 * @attr {boolean} multiple - Takes several files.
 * @attr {boolean} required - The form can't be sent without a file.
 * @attr {boolean} disabled - Disables the field.
 * @attr {"xsmall" | "small" | "medium" | "large" | "xlarge"} size - How large the field is, by the height and text of a control of the size; `medium` by default.
 * @attr {string} choose-label - The words in the area; `Choose a file` by default, or `Choose files`.
 * @attr {string} drop-label - The words after them, where files can be dropped: not on a touch screen; `or drop it here` by default, or `or drop them here`.
 * @attr {string} remove-label - The name of a remove button, with `{name}` for the file's name; `Remove {name}` by default.
 * @attr {string} refused-label - What is said of a file of another kind, with `{name}` for its name and `{kinds}` for the kinds in `accept`; by default `{name} can’t be used: only {kinds} files work here.`, or `{name} can’t be used here.` where a kind has no short name.
 * @fires input - The user picked, dropped or removed a file; it bubbles from the native input.
 * @fires change - The user picked, dropped or removed a file, after `input`; it bubbles from the native input.
 */
export class SwellFile extends SwellFieldElement {
  static override labelPosition = false;
  static override styles = styles;
  static override observedAttributes = [
    ...SwellFieldElement.observedAttributes,
    ...LABELS,
    ...DESCRIPTION,
    ...PASSED,
    ...FLAGS,
  ];

  /** The files as they were set: without `multiple`, which may be set after them, only the first counts. */
  #files: File[] = [];
  #rows = new Map<File, HTMLElement>();
  #control: HTMLInputElement | undefined;
  #label = create("label", "label");
  #choose = create("span", "choose");
  #drop = create("span", "drop");
  #box = create("div", "box");
  #list = create("div", "list");
  #refused = create("div", "refused");
  #description: Description | undefined;
  /** Whether the pick the browser is telling of changed the files; `undefined` between picks. */
  #changed: boolean | undefined;
  /** Set while the field fires its own events, for a drop or a removal. */
  #telling = false;
  #unsubscribe: (() => void) | undefined;

  constructor() {
    super();
    this.addEventListener("dragenter", this.#onDragOver);
    this.addEventListener("dragover", this.#onDragOver);
    this.addEventListener("dragleave", (event) => {
      const next = event.relatedTarget;
      if (!(next instanceof Node && this.contains(next))) this.#mark(false);
    });
    this.addEventListener("drop", this.#onDrop);
  }

  /** The picked files, in their order. Set it to show others, such as `[]` to clear the field; that fires no event. */
  get files(): File[] {
    return this.#files.slice(0, this.multiple ? undefined : 1);
  }

  set files(files: File[]) {
    const next = [...(files ?? [])];
    // A host that keeps the files itself sets the same ones after a pick, and what the field says of the refused ones stays.
    if (same(next, this.#files)) return;
    this.#show(next);
    this.#refuse([]);
  }

  get multiple(): boolean {
    return this.hasAttribute("multiple");
  }

  set multiple(value: boolean) {
    this.toggleAttribute("multiple", Boolean(value));
  }

  get disabled(): boolean {
    return this.hasAttribute("disabled");
  }

  set disabled(value: boolean) {
    this.toggleAttribute("disabled", Boolean(value));
  }

  get required(): boolean {
    return this.hasAttribute("required");
  }

  set required(value: boolean) {
    this.toggleAttribute("required", Boolean(value));
  }

  get invalid(): boolean {
    return this.hasAttribute("invalid");
  }

  set invalid(value: boolean) {
    this.toggleAttribute("invalid", Boolean(value));
  }

  get name(): string {
    return this.getAttribute("name") ?? "";
  }

  set name(value: string) {
    this.setAttribute("name", value);
  }

  override focus(options?: FocusOptions): void {
    this.#control?.focus(options);
  }

  override connectedCallback(): void {
    for (const name of [
      "multiple",
      "files",
      "disabled",
      "required",
      "invalid",
      "name",
    ])
      upgradeProperty(this, name);
    super.connectedCallback();
    this.#unsubscribe ??= onFormReset(this.#control as HTMLInputElement, () => {
      this.#show([]);
      this.#refuse([]);
    });
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#unsubscribe?.();
    this.#unsubscribe = undefined;
  }

  protected override render(): void {
    const id = `swell-file-${++count}`;
    this.#label.htmlFor = id;
    const control = create("input", "control");
    control.type = "file";
    control.id = id;
    control.addEventListener("input", this.#onPick);
    control.addEventListener("change", this.#onPick);
    // A file fixed and picked again is told of only by an empty input: the browser compares the names.
    control.addEventListener("click", (event) => {
      // Without a dialog no `cancel` brings the files back: a script's click opens none, unless the user has just pressed something, and nor does one that a listener cancels.
      if (navigator.userActivation?.isActive === false) return;
      control.value = "";
      setTimeout(() => {
        if (event.defaultPrevented) this.#show(this.#files);
      });
    });
    control.addEventListener("cancel", () => this.#show(this.#files));
    this.#control = control;
    const words = create("span", "words");
    words.append(this.#choose, " ", this.#drop);
    const prompt = create("span", "prompt", UPLOAD);
    prompt.setAttribute("aria-hidden", "true");
    prompt.append(words);
    const area = create("div", "area");
    area.append(control, prompt);
    this.#list.setAttribute("role", "list");
    this.#box.append(area, this.#list);
    this.#refused.setAttribute("role", "alert");
    this.#description = createDescription("swell-file", id);
    this.replaceChildren(
      this.#label,
      this.#box,
      this.#description.hint,
      this.#description.error,
      this.#refused,
    );
    for (const name of [...PASSED, ...FLAGS]) this.#pass(name);
    this.#syncLabels();
    this.#describe();
    this.#show(this.#files);
  }

  protected override update(name: string): void {
    if (!this.#control) return;
    if (PASSED.includes(name) || FLAGS.includes(name)) this.#pass(name);
    if (LABELS.includes(name)) this.#syncLabels();
    if (DESCRIPTION.includes(name)) this.#describe();
    if (name === "multiple") {
      this.#syncLabels();
      this.#show(this.#files);
    }
    if (name === "disabled" || name === "remove-label") this.#syncList();
  }

  #pass(name: string) {
    const control = this.#control as HTMLInputElement;
    const value = this.getAttribute(name);
    if (value === null) control.removeAttribute(name);
    else control.setAttribute(name, FLAGS.includes(name) ? "" : value);
  }

  #describe() {
    describe(
      this,
      this.#control as HTMLInputElement,
      this.#description as Description,
    );
  }

  /** Writes the label with its marker and the words in the area, which name a field without a label. */
  #syncLabels() {
    const control = this.#control as HTMLInputElement;
    const label = this.getAttribute("label") ?? "";
    const optional = this.getAttribute("optional");
    this.#label.textContent = label;
    this.#label.hidden = !label;
    if (label && optional) {
      const marker = create("span", "optional");
      marker.textContent = ` ${optional}`;
      this.#label.append(marker);
    }
    const several = this.multiple;
    this.#choose.textContent =
      this.getAttribute("choose-label") ??
      (several ? "Choose files" : "Choose a file");
    this.#drop.textContent =
      this.getAttribute("drop-label") ??
      (several ? "or drop them here" : "or drop it here");
    nameControl(this, control);
    if (!label && !control.hasAttribute("aria-label"))
      control.setAttribute("aria-label", this.#choose.textContent);
  }

  /** Makes `files` the field's: in the native input, which sends them, and in the list. */
  #show(files: File[]) {
    this.#files = [...new Set(files)];
    const control = this.#control;
    if (!control) return;
    const shown = this.files;
    // The one way to give a native input files; a document without it, such as jsdom, keeps them in the field.
    if (globalThis.DataTransfer && !same([...(control.files ?? [])], shown)) {
      const transfer = new DataTransfer();
      for (const file of shown) transfer.items.add(file);
      control.files = transfer.files;
    }
    // Without a title the browser shows its own on hover, "No file chosen".
    control.title = this.multiple ? "" : (shown[0]?.name ?? "");
    this.#syncList();
  }

  /** Adds and removes only the rows that changed, so the focus stays where it is. */
  #syncList() {
    const files = this.files;
    for (const [file, row] of this.#rows)
      if (!files.includes(file)) {
        row.remove();
        this.#rows.delete(file);
      }
    const label = this.getAttribute("remove-label") ?? "Remove {name}";
    files.forEach((file, index) => {
      const row = this.#rows.get(file) ?? this.#row(file);
      this.#rows.set(file, row);
      const there = this.#list.children[index];
      if (there !== row) this.#list.insertBefore(row, there ?? null);
      const remove = row.lastElementChild as HTMLButtonElement;
      remove.disabled = this.disabled;
      remove.setAttribute("aria-label", fill(label, { name: file.name }));
    });
    this.#list.hidden = files.length === 0;
  }

  #row(file: File): HTMLElement {
    const row = create("div", "item");
    row.setAttribute("role", "listitem");
    const picture = create("div", "picture", PAPER);
    const name = create("div", "name");
    name.textContent = name.title = file.name;
    const size = create("div", "size");
    size.textContent = sizeText(file.size, this);
    name.dir = size.dir = "auto";
    const about = create("div", "about");
    about.append(name, " ", size);
    const remove = create("button", "remove", CROSS);
    remove.type = "button";
    remove.addEventListener("click", () => this.#remove(file));
    row.append(picture, about, remove);
    if (file.type.startsWith("image/")) preview(file, picture);
    return row;
  }

  /** Removes a file and hands the focus to the next one's button, or to the area after the last. */
  #remove(file: File) {
    const index = this.files.indexOf(file);
    this.files = this.files.filter((each) => each !== file);
    const rows = this.#list.children;
    const next = rows[index] ?? rows[index - 1];
    (next?.querySelector("button") ?? this.#control)?.focus();
    this.#tell();
  }

  #tell() {
    this.#telling = true;
    for (const event of [
      new Event("input", { bubbles: true, composed: true }),
      new Event("change", { bubbles: true }),
    ])
      this.#control?.dispatchEvent(event);
    this.#telling = false;
  }

  /** Takes what the browser put into the native input; `input` and `change` both tell of one pick, and of none when every file was refused. */
  #onPick = (event: Event) => {
    if (this.#telling) return;
    this.#changed ??= this.#take([...(this.#control?.files ?? [])]);
    if (!this.#changed) event.stopImmediatePropagation();
    if (event.type === "change") this.#changed = undefined;
  };

  #onDragOver = (event: DragEvent) => {
    const transfer = event.dataTransfer;
    if (!transfer?.types.includes("Files")) return;
    // Cancelled on a disabled field too: the browser would open the file in place of the page.
    event.preventDefault();
    const disabled = this.#control?.matches(":disabled") ?? true;
    transfer.dropEffect = disabled ? "none" : "copy";
    this.#mark(!disabled);
  };

  #onDrop = (event: DragEvent) => {
    const transfer = event.dataTransfer;
    if (!transfer?.types.includes("Files")) return;
    event.preventDefault();
    this.#mark(false);
    if (this.#control?.matches(":disabled")) return;
    const folders = [...transfer.items]
      .filter((item) => item.kind === "file")
      .map((item) => item.webkitGetAsEntry()?.isDirectory);
    const taken = this.#take(
      [...transfer.files],
      (index) => folders[index] === true,
    );
    if (taken) this.#tell();
  };

  /** Shows that a drop would land here. */
  #mark(over: boolean) {
    this.#box.classList.toggle("swell-file-over", over);
  }

  /** Takes the files `accept` lists, says which others were refused, and returns whether the field's files changed. */
  #take(picked: File[], isFolder = (_index: number) => false): boolean {
    const accept = this.getAttribute("accept");
    const refused = picked.filter(
      (file, index) => isFolder(index) || !takes(accept, file),
    );
    const before = this.files;
    // The same file picked again is one file.
    const added = picked.filter(
      (file) =>
        !refused.includes(file) &&
        !(
          this.multiple &&
          before.some(
            (each) =>
              each.name === file.name &&
              each.size === file.size &&
              each.lastModified === file.lastModified,
          )
        ),
    );
    this.#show(
      this.multiple ? [...before, ...added] : added.length ? added : before,
    );
    this.#refuse(refused);
    return added.length > 0;
  }

  /** Says which files were refused, by name, or clears that. */
  #refuse(files: File[]) {
    const names =
      files
        .slice(0, 3)
        .map((file) => file.name)
        .join(", ") + (files.length > 3 ? ", …" : "");
    const kinds = kindNames(this.getAttribute("accept"));
    const own = this.getAttribute("refused-label");
    const words =
      own ??
      (kinds.length === 0 || kinds.some((kind) => kind.includes("/"))
        ? "{name} can’t be used here."
        : "{name} can’t be used: only {kinds} files work here.");
    this.#refused.textContent = files.length
      ? fill(words, {
          // Isolated, so a name from right to left leaves the words around it in order.
          name: `\u2068${names}\u2069`,
          kinds: new Intl.ListFormat(own ? languageOf(this) : "en").format(
            kinds,
          ),
        })
      : "";
  }
}

defineElement("swell-file", SwellFile);

declare global {
  interface HTMLElementTagNameMap {
    "swell-file": SwellFile;
  }
}
