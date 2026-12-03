import { describe, expect, test } from "bun:test";

import { applySettingsUpdate, parseStoredSettings, validateSettingsUpdate } from "@/lib/server/settings-validation";
import { settingsFor } from "@/lib/server/test-helpers";

const current = settingsFor("Africa/Tunis");

describe("validateSettingsUpdate", () => {
  test("accepts a partial, valid update", () => {
    expect(validateSettingsUpdate({ nightStartHour: 21, newPriceMicroEurosPerKwh: 180_000 }, current)).toEqual({
      ok: true,
      value: { nightStartHour: 21, newPriceMicroEurosPerKwh: 180_000 },
    });
  });

  test.each([
    ["a non-object body", 42],
    ["an unknown key", { nightStart: 3 }],
    ["an hour out of range", { nightEndHour: 24 }],
    ["a fractional hour", { nightEndHour: 5.5 }],
    ["an invalid timezone", { timezone: "Mars/Olympus" }],
    ["a float price", { newPriceMicroEurosPerKwh: 0.25 }],
    ["a price above 10 €/kWh", { newPriceMicroEurosPerKwh: 10_000_001 }],
    ["a string threshold", { tempAlertC: "80" }],
    ["equal night hours once merged", { nightStartHour: 6 }],
  ])("rejects %s with a French message", (_, body) => {
    const result = validateSettingsUpdate(body, current);
    expect(result.ok).toBe(false);
    expect(!result.ok && result.error.length).toBeGreaterThan(10);
  });
});

describe("applySettingsUpdate", () => {
  test("appends a tariff from the next whole minute and keeps the old ones", () => {
    const next = applySettingsUpdate(current, { newPriceMicroEurosPerKwh: 300_000, tempAlertC: 75 }, Date.parse("2026-12-03T10:15:42.500Z"));
    expect(next.tariffs).toEqual([...current.tariffs, { effectiveFrom: "2026-12-03T10:16:00.000Z", microEurosPerKwh: 300_000 }]);
    expect(next.tempAlertC).toBe(75);
    expect(current.tariffs).toHaveLength(1);
  });
});

describe("parseStoredSettings", () => {
  test("round-trips valid settings", () => {
    expect(parseStoredSettings(JSON.parse(JSON.stringify(current)))).toEqual({ ok: true, value: current });
  });
  test("refuses unordered tariffs", () => {
    const bad = { ...current, tariffs: [current.tariffs[0], { effectiveFrom: "1960-01-01T00:00:00Z", microEurosPerKwh: 1 }] };
    expect(parseStoredSettings(bad).ok).toBe(false);
  });
});
