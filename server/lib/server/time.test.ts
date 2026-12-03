import { describe, expect, test } from "bun:test";

import { currentOrLastNight, isNightHour, startOfLocalDayMs } from "@/lib/server/time";

const night = { nightStartHour: 20, nightEndHour: 6 };
const iso = (ms: number | undefined): string | undefined => (ms === undefined ? undefined : new Date(ms).toISOString());

describe("isNightHour", () => {
  test("night across midnight", () => {
    expect([19, 20, 23, 0, 5, 6, 12].map((h) => isNightHour(h, night))).toEqual([false, true, true, true, true, false, false]);
  });
  test("night within one day", () => {
    const early = { nightStartHour: 0, nightEndHour: 6 };
    expect([23, 0, 5, 6].map((h) => isNightHour(h, early))).toEqual([false, true, true, false]);
  });
  test("equal hours mean no night", () => {
    expect(isNightHour(3, { nightStartHour: 3, nightEndHour: 3 })).toBe(false);
  });
});

describe("startOfLocalDayMs", () => {
  test("Africa/Tunis (UTC+1): the school day starts at 23:00 UTC the day before", () => {
    expect(iso(startOfLocalDayMs(Date.parse("2026-12-02T23:30:00Z"), "Africa/Tunis"))).toBe("2026-12-02T23:00:00.000Z");
    expect(iso(startOfLocalDayMs(Date.parse("2026-12-02T22:30:00Z"), "Africa/Tunis"))).toBe("2026-12-01T23:00:00.000Z");
  });
  test("a DST day in Europe/Paris starts at the right offset", () => {
    // 2026-03-29: clocks go forward at 02:00; midnight was still CET (UTC+1).
    expect(iso(startOfLocalDayMs(Date.parse("2026-03-29T12:00:00Z"), "Europe/Paris"))).toBe("2026-03-28T23:00:00.000Z");
    expect(iso(startOfLocalDayMs(Date.parse("2026-03-30T12:00:00Z"), "Europe/Paris"))).toBe("2026-03-29T22:00:00.000Z");
  });
});

describe("currentOrLastNight", () => {
  const tz = "Africa/Tunis";
  test("during the evening: the night that started today, ending tomorrow morning", () => {
    const w = currentOrLastNight(Date.parse("2026-12-03T22:00:00Z"), tz, night);
    expect([iso(w?.startMs), iso(w?.endMs)]).toEqual(["2026-12-03T19:00:00.000Z", "2026-12-04T05:00:00.000Z"]);
  });
  test("after midnight: still the night that started yesterday", () => {
    const w = currentOrLastNight(Date.parse("2026-12-04T02:00:00Z"), tz, night);
    expect(iso(w?.startMs)).toBe("2026-12-03T19:00:00.000Z");
  });
  test("during the day: the last night, already over", () => {
    const w = currentOrLastNight(Date.parse("2026-12-04T10:00:00Z"), tz, night);
    expect([iso(w?.startMs), iso(w?.endMs)]).toEqual(["2026-12-03T19:00:00.000Z", "2026-12-04T05:00:00.000Z"]);
  });
  test("disabled when start equals end", () => {
    expect(currentOrLastNight(0, tz, { nightStartHour: 1, nightEndHour: 1 })).toBeNull();
  });
});
