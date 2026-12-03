import { describe, expect, test } from "bun:test";

import type { TelemetryMessage } from "@/lib/contract";
import { TelemetryStore } from "@/lib/server/store";
import { reading, settingsFor } from "@/lib/server/test-helpers";

const thresholds = { tempAlertC: 80, cpuAlertPercent: 90 };

/** One reading every 2 s from fromMs to toMs inclusive. */
function feed(store: TelemetryStore, fromMs: number, toMs: number, overrides: Partial<TelemetryMessage> = {}): void {
  for (let t = fromMs; t <= toMs; t += 2_000) store.ingest(reading(t, overrides), thresholds);
}

function energyMj(store: TelemetryStore, pcId = "labo-a-pc1"): number {
  const record = store.allRecords().find((r) => r.pcId === pcId);
  const day = Date.parse("2026-12-03T00:00:00Z");
  return record ? record.usage.sum(day, day + 86_400_000, "energyMj") : NaN;
}

describe("energy integration", () => {
  test("integer watts × ms between readings", () => {
    const store = new TelemetryStore();
    const t0 = Date.parse("2026-12-03T10:00:00Z");
    feed(store, t0, t0 + 10_000);
    expect(energyMj(store)).toBe(100 * 10_000);
  });

  test("a silent PC accumulates only up to the gap cap", () => {
    const store = new TelemetryStore();
    const t0 = Date.parse("2026-12-03T10:00:00Z");
    store.ingest(reading(t0), thresholds);
    store.ingest(reading(t0 + 3_600_000), thresholds);
    expect(energyMj(store)).toBe(100 * 6_000);
  });

  test("off readings use no energy, out-of-order readings are refused", () => {
    const store = new TelemetryStore();
    const t0 = Date.parse("2026-12-03T10:00:00Z");
    store.ingest(reading(t0, { isOn: false, watts: 0, cpuPercent: null, tempC: null }), thresholds);
    store.ingest(reading(t0 + 2_000), thresholds);
    expect(store.ingest(reading(t0 + 1_000), thresholds)).toBe("out_of_order");
    expect(energyMj(store)).toBe(0);
  });
});

describe("totals", () => {
  test("cost with a price change mid-day is exact", () => {
    const store = new TelemetryStore();
    const settings = settingsFor("UTC", {
      tariffs: [
        { effectiveFrom: "1970-01-01T00:00:00.000Z", microEurosPerKwh: 200_000 },
        { effectiveFrom: "2026-12-03T12:00:00.000Z", microEurosPerKwh: 300_000 },
      ],
    });
    feed(store, Date.parse("2026-12-03T10:00:00Z"), Date.parse("2026-12-03T14:00:00Z"));
    const totals = store.totals(Date.parse("2026-12-03T14:00:01Z"), settings);
    // 100 W × 2 h = 200 Wh at 0.20 € (40 000 µ€) + 200 Wh at 0.30 € (60 000 µ€)
    expect(totals.energyTodayWh).toBe(400);
    expect(totals.costTodayMicroEuros).toBe(100_000);
  });

  test("'today' starts at the school's midnight, not UTC's (Africa/Tunis)", () => {
    const store = new TelemetryStore();
    const settings = settingsFor("Africa/Tunis");
    // 22:50Z-23:10Z = 23:50-00:10 school time; the school day starts at 23:00Z.
    feed(store, Date.parse("2026-12-02T22:50:00Z"), Date.parse("2026-12-02T23:10:00Z"));
    const now = Date.parse("2026-12-02T23:10:01Z");
    const totals = store.totals(now, settings);
    expect(totals.energyTodayWh).toBe(17); // 100 W × 10 min = 16.7 Wh
    expect(totals.energyNightWh).toBe(33); // whole 20 min are inside the 20:00-06:00 night
    expect(store.pcStates(now, settings.timezone).find((p) => p.pcId === "labo-a-pc1")?.energyTodayWh).toBe(17);
    expect(totals.pcsOn).toBe(1);
    expect(totals.watts).toBe(100);
    expect(totals.pcsTotal).toBe(18);
  });

  test("a PC silent for longer than STALE_AFTER_MS is not counted as on", () => {
    const store = new TelemetryStore();
    const t0 = Date.parse("2026-12-03T10:00:00Z");
    store.ingest(reading(t0), thresholds);
    expect(store.totals(t0 + 16_000, settingsFor("UTC")).pcsOn).toBe(0);
    expect(store.pcStates(t0 + 16_000, "UTC").find((p) => p.pcId === "labo-a-pc1")?.isStale).toBe(true);
  });
});

describe("history", () => {
  test("one point per completed minute with data, averaged over the observed time", () => {
    const store = new TelemetryStore();
    const t0 = Date.parse("2026-12-03T10:00:00Z");
    feed(store, t0, t0 + 120_000);
    feed(store, t0, t0 + 120_000, { pcId: "labo-a-pc2", watts: 60 });
    const history = store.history(5, t0 + 150_000);
    expect(history.stepSeconds).toBe(60);
    expect(history.points).toEqual([
      { at: "2026-12-03T10:00:00.000Z", watts: 160, pcsOn: 2 },
      { at: "2026-12-03T10:01:00.000Z", watts: 160, pcsOn: 2 },
    ]);
    const pc1 = history.cpuByHour.find((c) => c.pcId === "labo-a-pc1");
    expect(pc1?.hourly).toHaveLength(24);
    expect(pc1?.hourly[23]).toBe(20);
    expect(pc1?.hourly[0]).toBeNull();
  });
});
