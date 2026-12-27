import { describe, expect, it } from "vitest";
import { addDays, weeksOf } from "./days.ts";
import { layOut, type Span } from "./lanes.ts";

const WEEK = weeksOf("2026-12", 0)[1] as string[];

interface Named extends Span {
  name: string;
}

/** Spans of a week from their days there, 0 to 6; a day before or after goes on into the weeks around it. */
const spans = (all: Record<string, [number, number]>): Named[] =>
  Object.entries(all).map(([name, [from, to]]) => ({
    name,
    first: addDays("2026-12-06", from),
    last: addDays("2026-12-06", to),
  }));

/** The lanes from the top as text, a letter per day. */
function drawn(all: Named[], most = 3): string[] {
  const { pieces, more } = layOut(WEEK, all, most);
  const lanes: string[][] = [];
  for (const { span, from, to, lane } of pieces) {
    const row = (lanes[lane] ??= Array.from({ length: 7 }, () => "·"));
    for (let day = from; day <= to; day++) {
      expect(row[day]).toBe("·");
      row[day] = span.name;
    }
  }
  const rows = Array.from(lanes, (lane) => lane?.join("") ?? "·······");
  return more.some(Boolean) ? [...rows, `+${more.join("")}`] : rows;
}

describe("layOut", () => {
  it("puts what overlaps on lanes of its own and what doesn't on the same one", () => {
    expect(
      drawn(spans({ a: [0, 2], b: [1, 3], c: [3, 5], d: [4, 4] })),
    ).toEqual(["aaaccc·", "·bbbd··"]);
  });

  it("cuts what starts before the week or ends after it", () => {
    expect(drawn(spans({ a: [-9, 1], b: [5, 20], c: [-3, 12] }))).toEqual([
      "aa···bb",
      "ccccccc",
    ]);
  });

  it("leaves out what is on other weeks", () => {
    expect(drawn(spans({ a: [-4, -1], b: [7, 9] }))).toEqual([]);
  });

  it("keeps a gap over a bar rather than moving it", () => {
    expect(
      drawn(spans({ a: [0, 1], b: [1, 4], c: [1, 1], d: [2, 2] })),
    ).toEqual(["aad····", "·bbbb··", "·c·····"]);
  });

  it("shows four, and three of five with a count of the rest", () => {
    const day = (names: string) =>
      spans(Object.fromEntries([...names].map((name) => [name, [2, 2]])));
    expect(drawn(day("abcd"))).toHaveLength(4);
    expect(drawn(day("abcde"))).toEqual([
      "··a····",
      "··b····",
      "··c····",
      "+0020000",
    ]);
  });

  it("shows a bar on its days with room, and counts it on the others", () => {
    expect(
      drawn(
        spans({
          a: [0, 6],
          b: [0, 6],
          c: [2, 3],
          d: [2, 2],
          e: [1, 4],
          f: [3, 3],
        }),
      ),
    ).toEqual(["aaaaaaa", "bbbbbbb", "·ecce··", "+0022000"]);
  });

  it("lays any week out without an overlap, a lost item, or a count of one", () => {
    // A small generator with a seed, so a failure repeats.
    let seed = 7;
    const random = (below: number) => {
      seed = (seed * 48271) % 2147483647;
      return seed % below;
    };
    for (let round = 0; round < 400; round++) {
      const all: Named[] = Array.from({ length: random(16) }, (_, index) => {
        const from = random(10) - 2;
        return {
          name: String(index),
          first: addDays("2026-12-06", from),
          last: addDays("2026-12-06", from + (random(3) ? 0 : random(9))),
        };
      });
      const most = random(4) + 1;
      const { pieces, more } = layOut(WEEK, all, most);
      WEEK.forEach((day, column) => {
        const here = pieces.filter(
          ({ from, to }) => from <= column && column <= to,
        );
        const count = all.filter(
          ({ first, last }) => first <= day && day <= last,
        ).length;
        const left = more[column] ?? 0;
        expect(new Set(here.map(({ lane }) => lane)).size).toBe(here.length);
        expect(new Set(here.map(({ span }) => span)).size).toBe(here.length);
        expect(here.length + left).toBe(count);
        expect(left).not.toBe(1);
        for (const { lane } of here)
          expect(lane).toBeLessThan(left ? most : most + 1);
      });
    }
  });

  it("shows everything without a limit", () => {
    const all = spans(
      Object.fromEntries([..."abcdefghij"].map((name) => [name, [0, 6]])),
    );
    expect(drawn(all, Infinity)).toHaveLength(10);
  });
});
