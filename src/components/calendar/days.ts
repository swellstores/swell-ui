/** Days are `YYYY-MM-DD` strings: they compare and sort as text, and neither a zone nor a clock change moves them. */

const DAY = 86_400_000;

const start = (day: string) => Date.parse(`${day}T00:00Z`);
const dayOf = (time: number) => new Date(time).toISOString().slice(0, 10);

export const addDays = (day: string, count: number): string =>
  dayOf(start(day) + count * DAY);

/** 0 for Sunday to 6 for Saturday. */
export const weekday = (day: string): number =>
  new Date(start(day)).getUTCDay();

const daysIn = (year: number, month: number) =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

/** The same day some months on, or the last one of a month that is too short. */
export function addMonths(day: string, count: number): string {
  const [year = 0, month = 1, date = 1] = day.split("-").map(Number);
  const first = new Date(Date.UTC(year, month - 1 + count, 1));
  const last = daysIn(first.getUTCFullYear(), first.getUTCMonth() + 1);
  return addDays(dayOf(first.getTime()), Math.min(date, last) - 1);
}

/** The weeks a wall calendar shows for a month, `YYYY-MM`, with the days around it that fill the first and the last one. */
export function weeksOf(month: string, firstDay: number): string[][] {
  const [year = 0, number = 1] = month.split("-").map(Number);
  const before = (weekday(`${month}-01`) - firstDay + 7) % 7;
  const first = addDays(`${month}-01`, -before);
  return Array.from(
    { length: Math.ceil((before + daysIn(year, number)) / 7) },
    (_, week) =>
      Array.from({ length: 7 }, (_, day) => addDays(first, week * 7 + day)),
  );
}

/** A day, with its time when it has one: what a clock in the calendar's zone shows, held as if that clock stood in UTC. */
export interface Moment {
  day: string;
  time: number | null;
}

const clocks = new Map<string | undefined, Intl.DateTimeFormat>();

/** What a clock in `zone`, or in the reader's own, shows at a time. */
function clock(time: number, zone: string | undefined): number {
  let format = clocks.get(zone);
  if (!format) {
    format = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
    });
    clocks.set(zone, format);
  }
  const part = Object.fromEntries(
    format.formatToParts(time).map(({ type, value }) => [type, Number(value)]),
  ) as Record<"year" | "month" | "day" | "hour" | "minute", number>;
  return Date.UTC(part.year, part.month - 1, part.day, part.hour, part.minute);
}

const ONLY_DAY = /^\d{4}-\d{2}-\d{2}$/;
/** A time that names no zone is already the calendar's. */
const OWN_TIME = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/;

/** Reads a day, a full time, a `Date` or its milliseconds; `null` for anything else. */
export function momentOf(
  value: unknown,
  zone: string | undefined,
): Moment | null {
  const text = typeof value === "string" ? value.trim() : "";
  const day = ONLY_DAY.test(text);
  const own = OWN_TIME.test(text);
  const time = day
    ? start(text)
    : own
      ? Date.parse(`${text.replace(" ", "T")}Z`)
      : value instanceof Date
        ? value.getTime()
        : typeof value === "number"
          ? value
          : Date.parse(text);
  // A number out of a date's range counts as none too, such as nanoseconds.
  if (Number.isNaN(new Date(time).getTime())) return null;
  const shown = day || own ? time : clock(time, zone);
  return { day: dayOf(shown), time: day ? null : shown };
}

/** The last day of what lasts from one moment to another: midnight ends the day before, as nothing of its own day is left. */
export function lastDay(from: Moment, to: Moment | null): string {
  if (!to || to.day <= from.day) return from.day;
  return to.time !== null && to.time % DAY === 0 ? addDays(to.day, -1) : to.day;
}

/** The regions whose week starts on Sunday or Saturday, by Unicode's CLDR; elsewhere it starts on Monday. */
const SUNDAY =
  "AG AS BD BR BS BT BW BZ CA CO DM DO ET GT GU HK HN ID IL IN JM JP KE KH KR LA MH MM MO MT MX MZ NI NP PA PE PH PK PR PT PY SA SG SV TH TT TW UM US VE VI WS YE ZA ZW";
const SATURDAY = "AE AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY";

/** The day a week starts on in a language's region, 0 for Sunday to 6 for Saturday. */
export function firstWeekday(language: string): number {
  const locale = new Intl.Locale(language) as Intl.Locale & {
    getWeekInfo?: () => { firstDay: number };
  };
  if (locale.getWeekInfo) return locale.getWeekInfo().firstDay % 7;
  const region = locale.maximize().region ?? "";
  if (SUNDAY.includes(region)) return 0;
  return SATURDAY.includes(region) ? 6 : 1;
}
