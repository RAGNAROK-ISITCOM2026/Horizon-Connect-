import { describe, expect, test } from "bun:test";
import type { Settings } from "@/lib/contract";
import { formFromSettings, formToUpdate } from "@/lib/client/settingsForm";

const SETTINGS: Settings = {
  tariffs: [{ effectiveFrom: "2026-01-01T00:00:00.000Z", microEurosPerKwh: 250_000 }],
  timezone: "Africa/Tunis",
  nightStartHour: 20,
  nightEndHour: 7,
  tempAlertC: 75,
  cpuAlertPercent: 90,
  idleWatts: 40,
  fullLoadExtraWatts: 80,
};

describe("formToUpdate", () => {
  test("an untouched form sends nothing", () => {
    const { update, errors } = formToUpdate(formFromSettings(SETTINGS), SETTINGS);
    expect(update).toEqual({});
    expect(errors).toEqual({});
  });

  test("sends only what changed, and a new price as integer micro-euros", () => {
    const form = { ...formFromSettings(SETTINGS), price: "0,2516", nightStartHour: "21", timezone: "Europe/Paris" };
    expect(formToUpdate(form, SETTINGS).update).toEqual({ newPriceMicroEurosPerKwh: 251_600, nightStartHour: 21, timezone: "Europe/Paris" });
  });

  test("the price in force is not appended again", () => {
    const form = { ...formFromSettings(SETTINGS), price: "0.25" };
    expect(formToUpdate(form, SETTINGS).update).toEqual({});
  });

  test("an empty night is refused before sending", () => {
    const form = { ...formFromSettings(SETTINGS), nightEndHour: "20" };
    const { update, errors } = formToUpdate(form, SETTINGS);
    expect(update).toEqual({});
    expect(errors.nightEndHour).toBeDefined();
  });

  test("bad values are reported per field and not sent", () => {
    const form = { ...formFromSettings(SETTINGS), tempAlertC: "abc", cpuAlertPercent: "150", timezone: "Mars/Olympus", price: "0,1234567" };
    const { update, errors } = formToUpdate(form, SETTINGS);
    expect(update).toEqual({});
    expect(Object.keys(errors).sort()).toEqual(["cpuAlertPercent", "price", "tempAlertC", "timezone"]);
  });
});
