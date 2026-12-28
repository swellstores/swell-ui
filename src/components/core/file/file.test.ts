import { afterEach, describe, expect, it, vi } from "vitest";
import { page, server, userEvent } from "vitest/browser";
import { configure } from "../../../runtime/config.ts";
import {
  emulatesForcedColors,
  inForcedColors,
  mount,
  probe,
  tabFromField,
} from "../../../testing/probe.ts";
import { SwellFile } from "./file.ts";

const control = (el: Element) => el.querySelector("input") as HTMLInputElement;
const part = (el: Element, name: string) =>
  el.querySelector(`.swell-file-${name}`) as HTMLElement;
const parts = (el: Element, name: string) => [
  ...el.querySelectorAll<HTMLElement>(`.swell-file-${name}`),
];
const texts = (el: Element, name: string) =>
  parts(el, name).map((each) => each.textContent);
const removeButton = (el: Element, name: string) =>
  el.querySelector(`[aria-label="Remove ${name}"]`) as HTMLButtonElement;

const file = (name: string, type = "text/csv", size = 12) =>
  new File(["x".repeat(size)], name, { type, lastModified: 1 });
const names = (files: ArrayLike<File> | null) =>
  Array.from(files ?? [], (each) => each.name);

/** Mounts a field and counts the events its host hears. */
function field(attributes = "", outside = "") {
  const host = mount(
    `<form>${outside}<swell-file ${attributes}></swell-file></form>`,
  );
  const el = host.querySelector("swell-file") as SwellFile;
  const heard: string[] = [];
  for (const type of ["input", "change"])
    el.addEventListener(type, () => heard.push(type));
  return { el, heard, form: host as unknown as HTMLFormElement };
}

/** Drags files over the field, and drops them. */
function drag(
  type: "dragover" | "dragleave" | "drop",
  target: Element,
  files: File[],
): DragEvent {
  const dataTransfer = new DataTransfer();
  for (const each of files) dataTransfer.items.add(each);
  const event = new DragEvent(type, {
    bubbles: true,
    cancelable: true,
    dataTransfer,
  });
  target.dispatchEvent(event);
  return event;
}

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
  configure({});
});

describe("swell-file", () => {
  it("is a file field named by its label and described by its hint", () => {
    const { el } = field('label="Costs" hint="One column with the SKU"');
    expect(control(el).labels?.[0]?.textContent).toBe("Costs");
    const id = control(el).getAttribute("aria-describedby") as string;
    expect(document.getElementById(id)?.textContent).toBe(
      "One column with the SKU",
    );
    expect(part(el, "words").textContent).toBe("Choose a file or drop it here");
  });

  it("takes its name from aria-label, or else from its own words, without a label", () => {
    const { el } = field('aria-label="Costs of July"');
    expect(control(el).getAttribute("aria-label")).toBe("Costs of July");
    expect(part(el, "label").hidden).toBe(true);
    el.removeAttribute("aria-label");
    expect(control(el).getAttribute("aria-label")).toBe("Choose a file");
    el.setAttribute("label", "Costs");
    expect(control(el).hasAttribute("aria-label")).toBe(false);
  });

  it("ends its label with the optional marker", () => {
    const { el } = field('label="Photo" optional="(optional)"');
    expect(part(el, "label").textContent).toBe("Photo (optional)");
  });

  it("passes its attributes to the native input", () => {
    const { el } = field('name="costs" accept=".csv" multiple required');
    const input = control(el);
    expect([input.name, input.accept, input.multiple, input.required]).toEqual([
      "costs",
      ".csv",
      true,
      true,
    ]);
    el.required = false;
    el.multiple = false;
    el.name = "prices";
    expect([input.name, input.multiple, input.required]).toEqual([
      "prices",
      false,
      false,
    ]);
  });

  it("keeps files and states set before it was defined", () => {
    const el = document.createElement("swell-file-later") as SwellFile;
    el.files = [file("a.csv"), file("b.csv")];
    el.multiple = true;
    el.disabled = true;
    document.body.append(el);
    customElements.define("swell-file-later", class extends SwellFile {});
    expect(names(el.files)).toEqual(["a.csv", "b.csv"]);
    expect(names(control(el).files)).toEqual(["a.csv", "b.csv"]);
    expect(control(el).disabled).toBe(true);
  });

  describe("picking", () => {
    it("shows the picked file with its size, sends it with the form and tells once", async () => {
      const { el, heard, form } = field('label="Costs" name="costs"');
      await userEvent.upload(control(el), file("costs.csv", "text/csv", 12345));
      expect(texts(el, "name")).toEqual(["costs.csv"]);
      expect(texts(el, "size")).toEqual(["12 kB"]);
      expect(names(el.files)).toEqual(["costs.csv"]);
      expect((new FormData(form).get("costs") as File).name).toBe("costs.csv");
      expect(heard).toEqual(["input", "change"]);
    });

    it("puts another file in the place of the first", async () => {
      const { el } = field();
      await userEvent.upload(control(el), file("a.csv"));
      await userEvent.upload(control(el), file("b.csv"));
      expect(texts(el, "name")).toEqual(["b.csv"]);
    });

    it("adds each pick to the files with multiple, a file picked twice once", async () => {
      const { el, heard } = field('multiple name="photos"');
      await userEvent.upload(control(el), [file("a.csv")]);
      const row = part(el, "item");
      drag("drop", el, [file("b.csv")]);
      drag("drop", el, [file("b.csv"), file("c.csv")]);
      expect(names(el.files)).toEqual(["a.csv", "b.csv", "c.csv"]);
      expect(names(control(el).files)).toEqual(["a.csv", "b.csv", "c.csv"]);
      expect(part(el, "item")).toBe(row);
      drag("drop", el, [file("c.csv")]);
      expect(heard).toHaveLength(6);
      el.multiple = false;
      expect(names(control(el).files)).toEqual(["a.csv"]);
    });

    /** Whether the user has just pressed something, which opens the dialog on a click by script. */
    const activation = (isActive: boolean) =>
      vi
        .spyOn(navigator, "userActivation", "get")
        .mockReturnValue({ isActive, hasBeenActive: true });

    it("empties the native input before the dialog, so a fixed file picked again is told of, and fills it when the dialog is left", () => {
      const { el } = field('name="costs"');
      el.files = [file("a.csv")];
      const input = control(el);
      activation(true);
      input.addEventListener("click", (event) => event.preventDefault());
      input.click();
      expect(input.files).toHaveLength(0);
      expect(names(el.files)).toEqual(["a.csv"]);
      input.dispatchEvent(new Event("cancel", { bubbles: true }));
      expect(names(input.files)).toEqual(["a.csv"]);
    });

    it("keeps the files in the native input after a click that opens no dialog", async () => {
      const { el } = field('name="costs"');
      el.files = [file("a.csv")];
      const input = control(el);
      activation(false);
      input.click();
      expect(names(input.files)).toEqual(["a.csv"]);
      activation(true);
      el.addEventListener("click", (event) => event.preventDefault());
      input.click();
      await expect.poll(() => names(input.files)).toEqual(["a.csv"]);
    });
  });

  describe("files", () => {
    it("shows the files the host sets, without an event, and clears them", () => {
      const { el, heard } = field("multiple");
      el.files = [file("a.csv"), file("b.csv")];
      expect(texts(el, "name")).toEqual(["a.csv", "b.csv"]);
      expect(names(control(el).files)).toEqual(["a.csv", "b.csv"]);
      el.files = [];
      expect(part(el, "list").hidden).toBe(true);
      expect(control(el).files).toHaveLength(0);
      el.files = null as unknown as File[];
      expect(el.files).toEqual([]);
      expect(heard).toEqual([]);
    });

    it("keeps the first file without multiple", () => {
      const { el } = field();
      el.files = [file("a.csv"), file("b.csv")];
      expect(names(el.files)).toEqual(["a.csv"]);
    });

    it("shows every file when multiple is set after them, as a framework may do", () => {
      const { el } = field();
      el.files = [file("a.csv"), file("b.csv")];
      el.multiple = true;
      expect(names(el.files)).toEqual(["a.csv", "b.csv"]);
      expect(names(control(el).files)).toEqual(["a.csv", "b.csv"]);
    });

    it("clears them when its form is reset", async () => {
      const { el, form } = field('label="Costs"');
      el.files = [file("a.csv")];
      form.reset();
      await expect.poll(() => el.files).toEqual([]);
      expect(parts(el, "item")).toHaveLength(0);
    });

    it("holds the form back while a required field has no file", () => {
      const { el, form } = field("required");
      expect(form.checkValidity()).toBe(false);
      el.files = [file("a.csv")];
      expect(form.checkValidity()).toBe(true);
    });

    it("writes sizes in the language around it, whatever it says", () => {
      const { el } = field("multiple");
      const sizes = (language: string) => {
        document.body.lang = language;
        el.files = [
          file("a", "", 0),
          file("b", "", 1),
          file("c", "", 1500),
          file("d", "", 999_600),
        ];
        const shown = texts(el, "size").map((text) =>
          text?.replaceAll(/\s/g, " "),
        );
        el.files = [];
        return shown;
      };
      expect(sizes("en")).toEqual(["0 bytes", "1 byte", "1.5 kB", "1 MB"]);
      expect(sizes("de")).toEqual(["0 Byte", "1 Byte", "1,5 kB", "1 MB"]);
      expect(sizes("en_US")).toHaveLength(4);
      document.body.removeAttribute("lang");
    });

    it("draws an image small, and keeps the icon for one the browser can't read", async () => {
      const canvas = document.createElement("canvas");
      canvas.width = 40;
      canvas.height = 10;
      const context = canvas.getContext("2d") as CanvasRenderingContext2D;
      context.fillStyle = "rgb(255, 0, 0)";
      context.fillRect(15, 0, 10, 10);
      const blob = await new Promise<Blob | null>((done) =>
        canvas.toBlob(done),
      );
      const { el } = field("multiple");
      el.files = [
        file("broken.png", "image/png"),
        new File([blob as Blob], "red.png", { type: "image/png" }),
      ];
      await expect.poll(() => el.querySelectorAll("canvas")).toHaveLength(1);
      const drawn = el.querySelector("canvas") as HTMLCanvasElement;
      expect(drawn.closest(".swell-file-item")?.textContent).toContain("red");
      // The middle of the wide image fills the square.
      const [red, , , alpha] = (
        drawn.getContext("2d") as CanvasRenderingContext2D
      ).getImageData(20, 56, 1, 1).data;
      expect([red, alpha]).toEqual([255, 255]);
      expect(parts(el, "picture")[0]?.querySelector("svg")).not.toBeNull();
    });
  });

  describe("accept", () => {
    const refused = (accept: string, each: File) => {
      const { el } = field(`accept="${accept}"`);
      drag("drop", control(el), [each]);
      return el.files.length === 0;
    };

    it("takes a file by its extension or its type, whatever their case", () => {
      expect(refused(".csv", file("A.CSV", ""))).toBe(false);
      expect(refused(".csv", file("a.txt", "text/plain"))).toBe(true);
      expect(refused("image/*", file("a.png", "image/png"))).toBe(false);
      expect(refused("image/*", file("a.csv"))).toBe(true);
      expect(refused("image/png, .pdf", file("a.pdf", ""))).toBe(false);
      expect(refused("*/*", file("a.csv"))).toBe(false);
      expect(refused("csv", file("a.txt", "text/plain"))).toBe(false);
    });

    it("takes a CSV that the system calls a spreadsheet or can't name", () => {
      const excel = "application/vnd.ms-excel";
      expect(refused("text/csv", file("a.csv", excel))).toBe(false);
      expect(refused("text/csv", file("a.csv", ""))).toBe(false);
      expect(refused("text/csv", file("a.xls", excel))).toBe(true);
    });

    it("says in words which files it refused, tells the host nothing and keeps its file", async () => {
      const { el, heard } = field('accept=".csv,.xlsx,image/*"');
      el.files = [file("a.csv")];
      const input = control(el);
      const transfer = new DataTransfer();
      transfer.items.add(file("notes.txt", "text/plain"));
      input.files = transfer.files;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      await expect
        .element(page.getByRole("alert").filter({ hasText: "notes.txt" }))
        .toHaveTextContent(
          "\u2068notes.txt\u2069 can’t be used: only .csv, .xlsx, and image files work here.",
        );
      expect(names(el.files)).toEqual(["a.csv"]);
      expect(names(input.files)).toEqual(["a.csv"]);
      expect(heard).toEqual([]);
      await userEvent.upload(input, file("b.csv"));
      expect(part(el, "refused").textContent).toBe("");
    });

    it("keeps what it says while the host sets the files it was told of, and drops it on a reset", async () => {
      const { el, form } = field('accept=".csv" multiple');
      el.addEventListener("change", () => (el.files = [...el.files]));
      drag("drop", el, [file("a.csv"), file("notes.txt", "text/plain")]);
      expect(names(el.files)).toEqual(["a.csv"]);
      expect(part(el, "refused").textContent).toContain("notes.txt");
      form.reset();
      await expect.poll(() => part(el, "refused").textContent).toBe("");
    });

    it("takes the good files of a pick and names up to three others", () => {
      const { el, heard } = field(
        'lang="fr" accept="application/vnd.ms-excel,.csv" multiple refused-label="Pas de {name}, mais {kinds}."',
      );
      const others = ["1.txt", "2.txt", "3.txt", "4.txt"].map((name) =>
        file(name, "text/plain"),
      );
      drag("drop", el, [...others, file("a.xls", "application/vnd.ms-excel")]);
      expect(names(el.files)).toEqual(["a.xls"]);
      expect(part(el, "refused").textContent).toBe(
        "Pas de \u20681.txt, 2.txt, 3.txt, …\u2069, mais application/vnd.ms-excel et .csv.",
      );
      el.removeAttribute("refused-label");
      drag("drop", el, [file("1.txt", "text/plain")]);
      expect(part(el, "refused").textContent).toBe(
        "\u20681.txt\u2069 can’t be used here.",
      );
      expect(heard).toEqual(["input", "change"]);
    });
  });

  describe("dropping", () => {
    it("shows where a file lands and takes it as a pick", () => {
      const { el, heard } = field('name="costs"');
      const over = drag("dragover", control(el), [file("a.csv")]);
      expect(over.defaultPrevented).toBe(true);
      expect(part(el, "over")).not.toBeNull();
      drag("dragleave", el, []);
      expect(part(el, "over")).toBeNull();
      drag("dragover", el, [file("a.csv")]);
      drag("drop", control(el), [file("a.csv")]);
      expect(part(el, "over")).toBeNull();
      expect(names(control(el).files)).toEqual(["a.csv"]);
      expect(heard).toEqual(["input", "change"]);
    });

    it("leaves a dragged text alone", () => {
      const { el } = field();
      const dataTransfer = new DataTransfer();
      dataTransfer.setData("text/plain", "a");
      const event = new DragEvent("dragover", {
        bubbles: true,
        cancelable: true,
        dataTransfer,
      });
      el.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
    });

    it("takes nothing while disabled, and keeps the browser from opening the file", () => {
      const { el, heard } = field("disabled");
      const over = drag("dragover", el, [file("a.csv")]);
      expect(over.defaultPrevented).toBe(true);
      expect(part(el, "over")).toBeNull();
      expect(drag("drop", el, [file("a.csv")]).defaultPrevented).toBe(true);
      expect(el.files).toEqual([]);
      expect(heard).toEqual([]);
    });
  });

  describe("removing", () => {
    it("removes a file with its button and hands the focus on", async () => {
      const { el, heard } = field('multiple name="photos"');
      el.files = [file("a.csv"), file("b.csv"), file("c.csv")];
      await userEvent.click(removeButton(el, "b.csv"));
      expect(names(control(el).files)).toEqual(["a.csv", "c.csv"]);
      expect(document.activeElement).toBe(removeButton(el, "c.csv"));
      await userEvent.keyboard("{Enter}");
      expect(document.activeElement).toBe(removeButton(el, "a.csv"));
      await userEvent.keyboard("{Enter}");
      expect(document.activeElement).toBe(control(el));
      expect(el.files).toEqual([]);
      expect(heard).toHaveLength(6);
    });

    it("names its buttons with remove-label", () => {
      const { el } = field('remove-label="{name} entfernen"');
      el.files = [file("a.csv")];
      const button = part(el, "remove");
      expect(button.getAttribute("aria-label")).toBe("a.csv entfernen");
      el.setAttribute("remove-label", "Retirer {name}");
      expect(button.getAttribute("aria-label")).toBe("Retirer a.csv");
    });

    it("is reached with Tab after the area", async () => {
      tabFromField();
      const { el } = field();
      el.files = [file("a.csv")];
      const tab = server.browser === "webkit" ? "{Alt>}{Tab}{/Alt}" : "{Tab}";
      await userEvent.keyboard(tab);
      expect(document.activeElement).toBe(control(el));
      await userEvent.keyboard(tab);
      expect(document.activeElement).toBe(removeButton(el, "a.csv"));
    });
  });

  it("disables its buttons with the field, and with a fieldset around it", () => {
    const { el } = field();
    el.files = [file("a.csv")];
    el.disabled = true;
    expect([control(el), part(el, "remove")]).toSatisfy((all: Element[]) =>
      all.every((each) => each.matches(":disabled")),
    );
    el.disabled = false;
    const fieldset = document.createElement("fieldset");
    fieldset.disabled = true;
    el.before(fieldset);
    fieldset.append(el);
    expect(part(el, "remove").matches(":disabled")).toBe(true);
    drag("drop", el, [file("b.csv")]);
    expect(names(el.files)).toEqual(["a.csv"]);
  });

  it.each([0.5, 1])(
    "fades the button of a disabled field where the field's own fade is %s",
    (opacity) => {
      configure({ field: { disabled: { opacity } } });
      const { el } = field("disabled");
      el.files = [file("a.csv")];
      const button = part(el, "remove");
      let shown = 1;
      for (let each: Element | null = button; each; each = each.parentElement)
        shown *= Number(getComputedStyle(each).opacity);
      expect(shown).toBe(0.5);
    },
  );

  it("shows its error and marks the input while invalid", () => {
    const { el } = field('label="Costs" error="Choose a file."');
    expect(part(el, "error").hidden).toBe(true);
    el.invalid = true;
    expect(part(el, "error").hidden).toBe(false);
    expect(control(el).getAttribute("aria-invalid")).toBe("true");
    const area = part(el, "area");
    expect(getComputedStyle(area).borderTopColor).toBe(
      probe("var(--swell-color-danger)"),
    );
  });

  it("takes its words from its attributes", () => {
    const { el } = field('multiple choose-label="Elige" drop-label="o suelta"');
    expect(part(el, "words").textContent).toBe("Elige o suelta");
    el.removeAttribute("choose-label");
    el.removeAttribute("drop-label");
    expect(part(el, "words").textContent).toBe(
      "Choose files or drop them here",
    );
  });

  it("keeps its files when it moves", () => {
    const { el } = field();
    el.files = [file("a.csv")];
    const box = part(el, "box");
    document.body.append(el);
    expect(part(el, "box")).toBe(box);
    expect(names(control(el).files)).toEqual(["a.csv"]);
  });

  it("works in a document without DataTransfer, such as jsdom", () => {
    const { el } = field();
    vi.stubGlobal("DataTransfer", undefined);
    el.files = [file("a.csv")];
    expect(texts(el, "name")).toEqual(["a.csv"]);
    el.files = [];
    expect(el.files).toEqual([]);
    vi.unstubAllGlobals();
  });

  describe("layout", () => {
    const height = (el: Element) => el.getBoundingClientRect().height;

    it("keeps its height when a file takes the place of the words", () => {
      for (const size of ["xsmall", "small", "medium", "large", "xlarge"]) {
        const { el } = field(`size="${size}" label="Costs"`);
        const before = height(el);
        el.files = [file("a.csv")];
        expect(height(el)).toBe(before);
      }
    });

    it("opens the dialog from the whole area, beside the remove button", () => {
      const { el } = field("");
      el.files = [file("a.csv")];
      const box = part(el, "area").getBoundingClientRect();
      const at = (x: number, y: number) => document.elementFromPoint(x, y);
      expect(at(box.left + 3, box.top + 3)).toBe(control(el));
      expect(at(box.left + box.width / 2, box.top + box.height / 2)).toBe(
        control(el),
      );
      const remove = part(el, "remove").getBoundingClientRect();
      expect(
        part(el, "remove").contains(
          at(remove.left + remove.width / 2, remove.top + remove.height / 2),
        ),
      ).toBe(true);
    });

    it("cuts a long name inside its box and keeps the whole in its title", () => {
      const { el } = field("");
      const name = `${"a long name ".repeat(12)}.csv`;
      (el.parentElement as HTMLElement).style.width = "240px";
      el.files = [file(name)];
      expect(el.scrollWidth).toBeLessThanOrEqual(240);
      expect(part(el, "name").title).toBe(name);
      expect(control(el).title).toBe(name);
      drag("drop", el, [file(name, "text/plain")]);
      expect(el.scrollWidth).toBeLessThanOrEqual(240);
    });

    it("scrolls a long list, and gives its buttons at least 24px", () => {
      const { el } = field('multiple size="xsmall"');
      el.files = Array.from({ length: 500 }, (_, index) =>
        file(`${index}.csv`),
      );
      const list = part(el, "list");
      expect(list.scrollHeight).toBeGreaterThan(list.clientHeight);
      expect(list.clientHeight).toBeLessThan(280);
      const button = part(el, "remove").getBoundingClientRect();
      expect(Math.min(button.width, button.height)).toBeGreaterThanOrEqual(24);
    });

    it("takes no room for an empty message", () => {
      const { el } = field("");
      expect(height(el)).toBe(height(part(el, "box")));
    });

    it("takes the border under the pointer from file.hover.color.border", async () => {
      configure({
        components: {
          file: { hover: { color: { border: "rgb(1, 2, 3)" } } },
        },
      });
      const { el } = field("");
      await userEvent.hover(control(el));
      const area = part(el, "area");
      await expect
        .poll(() => getComputedStyle(area).borderTopColor)
        .toBe("rgb(1, 2, 3)");
    });

    it.runIf(emulatesForcedColors)(
      "outlines a drop with forced colors, which drop the ring",
      async () => {
        const { el } = field("");
        await inForcedColors(() => {
          drag("dragover", el, [file("a.csv")]);
          expect(getComputedStyle(part(el, "area")).outlineStyle).toBe("solid");
        });
      },
    );
  });
});
