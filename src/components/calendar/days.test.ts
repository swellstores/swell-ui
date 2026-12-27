import { describe, expect, it } from "vitest";
import {
  addDays,
  addMonths,
  firstWeekday,
  lastDay,
  momentOf,
  weekday,
  weeksOf,
} from "./days.ts";

const LA = "America/Los_Angeles";
/** What a clock in a zone shows at a time, as `YYYY-MM-DD HH:MM`; a day alone has no time. */
const shown = (value: unknown, zone = "UTC") => {
  const moment = momentOf(value, zone);
  if (!moment) return null;
  if (moment.time === null) return moment.day;
  const text = new Date(moment.time).toISOString();
  expect(text.slice(0, 10)).toBe(moment.day);
  return text.slice(0, 16).replace("T", " ");
};

describe("days", () => {
  it("adds days across months, years, leap days and changes of the clock", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
    expect(addDays("2026-03-08", 1)).toBe("2026-03-09");
    expect(addDays("2026-11-01", 1)).toBe("2026-11-02");
    expect(weekday("2026-12-26")).toBe(6);
  });

  it("adds months, on the last day of one that is too short", () => {
    expect(addMonths("2026-12-15", 1)).toBe("2027-01-15");
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonths("2027-01-01", -1)).toBe("2026-12-01");
    expect(addMonths("2026-03-31", -1)).toBe("2026-02-28");
  });
});

describe("weeksOf", () => {
  // The months of 2026 and 2027 that start on Sunday, Monday, and so on.
  const STARTS = [
    "2026-02",
    "2026-06",
    "2026-09",
    "2026-07",
    "2026-10",
    "2026-05",
    "2026-08",
  ];

  it.each(STARTS)("holds every day of %s once, in full weeks", (month) => {
    expect(weekday(`${month}-01`)).toBe(STARTS.indexOf(month));
    for (let first = 0; first < 7; first++) {
      const weeks = weeksOf(month, first);
      const days = weeks.flat();
      for (const week of weeks) {
        expect(week).toHaveLength(7);
        expect(weekday(week[0] as string)).toBe(first);
        // No week is of the months around it only.
        expect(week.some((day) => day.startsWith(month))).toBe(true);
      }
      days.forEach((day, index) =>
        expect(day).toBe(addDays(days[0] as string, index)),
      );
      expect(days).toContain(`${month}-01`);
      expect(days).toContain(addDays(addMonths(`${month}-01`, 1), -1));
    }
  });

  it("takes four to six weeks", () => {
    expect(weeksOf("2026-02", 0)).toHaveLength(4);
    expect(weeksOf("2026-12", 0)).toHaveLength(5);
    expect(weeksOf("2026-08", 0)).toHaveLength(6);
  });

  it("goes over a year's end both ways", () => {
    expect(weeksOf("2026-12", 0).at(-1)).toEqual([
      "2026-12-27",
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
    ]);
    expect(weeksOf("2027-01", 1)[0]?.[0]).toBe("2026-12-28");
  });
});

describe("momentOf", () => {
  it("keeps a day in every zone", () => {
    for (const zone of ["Pacific/Kiritimati", "Pacific/Pago_Pago", LA])
      expect(shown("2026-12-28", zone)).toBe("2026-12-28");
  });

  it("shows a full time on the zone's day and clock", () => {
    expect(shown("2026-12-29T02:00:00Z", LA)).toBe("2026-12-28 18:00");
    expect(shown("2026-12-29T02:00:00Z", "Asia/Tokyo")).toBe(
      "2026-12-29 11:00",
    );
    expect(shown("2026-12-31T10:30Z", "Pacific/Kiritimati")).toBe(
      "2027-01-01 00:30",
    );
    expect(shown("2027-01-01T10:30Z", "Pacific/Pago_Pago")).toBe(
      "2026-12-31 23:30",
    );
    expect(shown("2026-12-28T18:00:00+05:45", "Asia/Kathmandu")).toBe(
      "2026-12-28 18:00",
    );
  });

  it("follows the changes of the clock", () => {
    // 2 AM is skipped in spring and 1 AM comes twice in autumn.
    expect(shown("2026-03-08T09:59Z", LA)).toBe("2026-03-08 01:59");
    expect(shown("2026-03-08T10:00Z", LA)).toBe("2026-03-08 03:00");
    expect(shown("2026-11-01T08:30Z", LA)).toBe("2026-11-01 01:30");
    expect(shown("2026-11-01T09:30Z", LA)).toBe("2026-11-01 01:30");
    expect(shown("2026-11-02T07:59Z", LA)).toBe("2026-11-01 23:59");
    // Lord Howe Island moves by half an hour.
    expect(shown("2026-10-03T15:30Z", "Australia/Lord_Howe")).toBe(
      "2026-10-04 02:30",
    );
    // In Cairo midnight itself is skipped.
    expect(shown("2026-04-23T22:00Z", "Africa/Cairo")).toBe("2026-04-24 01:00");
  });

  it("reads a time without a zone as the calendar's own", () => {
    for (const zone of ["Pacific/Kiritimati", LA]) {
      expect(shown("2026-12-28T18:00", zone)).toBe("2026-12-28 18:00");
      expect(shown("2026-12-28 18:00:30", zone)).toBe("2026-12-28 18:00");
    }
  });

  it("reads a Date and its milliseconds", () => {
    const date = new Date("2026-12-29T02:00:00Z");
    expect(shown(date, LA)).toBe("2026-12-28 18:00");
    expect(shown(date.getTime(), LA)).toBe("2026-12-28 18:00");
  });

  it.each([null, undefined, "", " ", "soon", NaN, {}, [], true, new Date("x")])(
    "is null for %s",
    (value) => expect(momentOf(value, "UTC")).toBeNull(),
  );
});

describe("lastDay", () => {
  const last = (from: string, to: string | null) =>
    lastDay(momentOf(from, LA) as never, to ? momentOf(to, LA) : null);

  it("is the last day itself, or the one a time falls on", () => {
    expect(last("2026-12-28", "2026-12-30")).toBe("2026-12-30");
    expect(last("2026-12-28", null)).toBe("2026-12-28");
    expect(last("2026-12-28T18:00", "2026-12-29T02:00")).toBe("2026-12-29");
  });

  it("is the day before a midnight, which has nothing of its own day", () => {
    expect(last("2026-12-28T18:00", "2026-12-29T00:00")).toBe("2026-12-28");
    expect(last("2026-12-28T00:00", "2026-12-31T00:00")).toBe("2026-12-30");
  });

  it("is the first day of what ends before it starts", () => {
    expect(last("2026-12-28", "2026-12-20")).toBe("2026-12-28");
  });
});

describe("firstWeekday", () => {
  it("follows the language's region", () => {
    const days = ["en-US", "en-GB", "de", "ar-EG", "pt-BR", "ja", "fa"];
    expect(days.map(firstWeekday)).toEqual([0, 1, 1, 6, 0, 0, 6]);
  });

  it("knows the regions by itself where the browser doesn't", () => {
    const prototype = Intl.Locale.prototype as object;
    const own = Object.getOwnPropertyDescriptor(prototype, "getWeekInfo");
    Reflect.deleteProperty(prototype, "getWeekInfo");
    try {
      const days = ["en-US", "en-GB", "de", "ar-EG", "pt-BR", "ja", "fa"];
      expect(days.map(firstWeekday)).toEqual([0, 1, 1, 6, 0, 0, 6]);
    } finally {
      if (own) Object.defineProperty(prototype, "getWeekInfo", own);
    }
  });
});
