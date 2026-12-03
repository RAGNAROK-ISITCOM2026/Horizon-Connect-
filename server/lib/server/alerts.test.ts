import { describe, expect, test } from "bun:test";

import type { TelemetryMessage } from "@/lib/contract";
import { computeAlerts } from "@/lib/server/alerts";
import { TelemetryStore } from "@/lib/server/store";
import { reading, settingsFor } from "@/lib/server/test-helpers";

const settings = settingsFor("UTC");
const t0 = Date.parse("2026-12-03T10:00:00Z");

function storeWith(fromMs: number, toMs: number, overrides: Partial<TelemetryMessage>): TelemetryStore {
  const store = new TelemetryStore();
  for (let t = fromMs; t <= toMs; t += 2_000) store.ingest(reading(t, overrides), settings);
  return store;
}

const alertsAt = (store: TelemetryStore, nowMs: number, nightStartMs: number | null = null) =>
  computeAlerts(store.allRecords(), { nowMs, settings, nightStartMs });

describe("alerts", () => {
  test("hot at or above the threshold, with a stable id and the start time", () => {
    const alerts = alertsAt(storeWith(t0, t0 + 10_000, { tempC: 80 }), t0 + 11_000);
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({ id: "hot:labo-a-pc1", kind: "hot", since: new Date(t0).toISOString() });
    expect(alerts[0].message).toContain("Labo A · PC 1");
  });

  test("cpu only once it has lasted 60 s", () => {
    expect(alertsAt(storeWith(t0, t0 + 58_000, { cpuPercent: 95 }), t0 + 59_000)).toEqual([]);
    const sustained = alertsAt(storeWith(t0, t0 + 60_000, { cpuPercent: 95 }), t0 + 61_000);
    expect(sustained.map((a) => a.id)).toEqual(["cpu:labo-a-pc1"]);
  });

  test("night_on while the night is in progress, since the later of power-on and nightfall", () => {
    const store = storeWith(t0, t0 + 10_000, {});
    expect(alertsAt(store, t0 + 11_000)).toEqual([]);
    const night = alertsAt(store, t0 + 11_000, t0 + 4_000);
    expect(night).toMatchObject([{ id: "night_on:labo-a-pc1", since: new Date(t0 + 4_000).toISOString() }]);
  });

  test("stale replaces live alerts when a PC that was on goes silent", () => {
    const alerts = alertsAt(storeWith(t0, t0 + 2_000, { tempC: 90 }), t0 + 2_000 + 15_001);
    expect(alerts).toMatchObject([{ id: "stale:labo-a-pc1", kind: "stale", since: new Date(t0 + 2_000).toISOString() }]);
  });

  test("no stale alert after an 'off' reading: that is a PC shutting down", () => {
    const store = storeWith(t0, t0, { isOn: false, watts: 0, cpuPercent: null, tempC: null });
    expect(alertsAt(store, t0 + 60_000)).toEqual([]);
  });
});
