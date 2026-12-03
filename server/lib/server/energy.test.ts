import { describe, expect, test } from "bun:test";

import { costMicroEuros, heldDurationMs, millijoulesToWh, splitAtBuckets, tariffPeriods } from "@/lib/server/energy";

describe("heldDurationMs", () => {
  test("holds the previous reading for the real gap", () => {
    expect(heldDurationMs(1_000, 3_000, 6_000)).toBe(2_000);
  });
  test("caps a long silence", () => {
    expect(heldDurationMs(0, 3_600_000, 6_000)).toBe(6_000);
  });
  test("counts nothing for out-of-order readings", () => {
    expect(heldDurationMs(5_000, 4_000, 6_000)).toBe(0);
  });
});

describe("splitAtBuckets", () => {
  test("splits a segment crossing a minute boundary exactly", () => {
    expect(splitAtBuckets(58_000, 4_000, 60_000)).toEqual([
      { startMs: 58_000, durationMs: 2_000 },
      { startMs: 60_000, durationMs: 2_000 },
    ]);
  });
  test("returns nothing for an empty segment", () => {
    expect(splitAtBuckets(1_000, 0, 60_000)).toEqual([]);
  });
});

describe("cost", () => {
  test("rounds once, half up, to whole µ€", () => {
    // 61 W for 7 s = 427 000 mJ; × 250 000 µ€/kWh / 3.6e9 = 29.65 µ€
    expect(costMicroEuros([{ millijoules: 61 * 7_000, microEurosPerKwh: 250_000 }])).toBe(30);
  });
  test("stays exact beyond 2^53", () => {
    // 1e12 mJ × 1e7 = 1e19 > 2^53; 1e19 / 3.6e9 = 2 777 777 777.78
    expect(costMicroEuros([{ millijoules: 1e12, microEurosPerKwh: 10_000_000 }])).toBe(2_777_777_778);
  });
  test("1 kWh at 0.25 €/kWh is 250 000 µ€", () => {
    expect(costMicroEuros([{ millijoules: 3_600_000_000, microEurosPerKwh: 250_000 }])).toBe(250_000);
    expect(millijoulesToWh(3_600_000_000)).toBe(1000);
  });
});

describe("tariffPeriods", () => {
  const tariffs = [
    { effectiveFrom: "1970-01-01T00:00:00.000Z", microEurosPerKwh: 200_000 },
    { effectiveFrom: "2026-12-03T12:00:00.000Z", microEurosPerKwh: 300_000 },
  ];
  test("splits a day at the price change", () => {
    const from = Date.parse("2026-12-03T00:00:00Z");
    const to = Date.parse("2026-12-04T00:00:00Z");
    expect(tariffPeriods(tariffs, from, to)).toEqual([
      { startMs: from, endMs: Date.parse("2026-12-03T12:00:00Z"), microEurosPerKwh: 200_000 },
      { startMs: Date.parse("2026-12-03T12:00:00Z"), endMs: to, microEurosPerKwh: 300_000 },
    ]);
  });
  test("applies the first price before its date", () => {
    const later = [{ effectiveFrom: "2030-01-01T00:00:00.000Z", microEurosPerKwh: 1 }];
    expect(tariffPeriods(later, 0, 10)).toEqual([{ startMs: 0, endMs: 10, microEurosPerKwh: 1 }]);
  });
});
