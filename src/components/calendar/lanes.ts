/** What lasts from a day to another. */
export interface Span {
  first: string;
  last: string;
}

/** A part of a span in one week: the days it covers there, 0 to 6, and its lane, 0 at the top. */
export interface Piece<T extends Span> {
  span: T;
  from: number;
  to: number;
  lane: number;
}

/**
 * Lays the spans of a week in lanes, one bar each, in the order given: each takes the highest lane that is free on all its days.
 * A day shows `most`, or one more in the line that would only say "1 more", and counts the others.
 * A span that is too much for some of its days still shows on the ones with room, in pieces, so no day hides what it has room for.
 */
export function layOut<T extends Span>(
  week: readonly string[],
  spans: readonly T[],
  most: number,
): { pieces: Piece<T>[]; more: number[] } {
  const here = spans
    .map((span) => ({
      span,
      from: week.findIndex((day) => day >= span.first),
      to: week.findLastIndex((day) => day <= span.last),
    }))
    .filter(({ from, to }) => from >= 0 && to >= from);
  const room = week.map((_, day) =>
    here.filter(({ from, to }) => from <= day && day <= to).length > most + 1
      ? most
      : most + 1,
  );
  const taken = week.map(() => new Set<number>());
  const more = week.map(() => 0);
  const pieces: Piece<T>[] = [];

  /** The day after the last one, from `day` on, on which the lane is free. */
  const free = (lane: number, day: number, to: number) => {
    let end = day;
    while (end <= to && lane < (room[end] ?? 0) && !taken[end]?.has(lane))
      end += 1;
    return end;
  };

  for (const { span, from, to } of here) {
    for (let day = from; day <= to;) {
      let lane = 0;
      let end = day;
      for (let each = 0; each < (room[day] ?? 0) && end <= to; each++) {
        const next = free(each, day, to);
        if (next > end) [lane, end] = [each, next];
      }
      if (end === day) {
        more[day] = (more[day] ?? 0) + 1;
        day += 1;
        continue;
      }
      pieces.push({ span, from: day, to: end - 1, lane });
      for (; day < end; day++) taken[day]?.add(lane);
    }
  }
  return { pieces, more };
}
