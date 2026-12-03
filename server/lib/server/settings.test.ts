import { describe, expect, test } from "bun:test";
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { SettingsSaveError, createSettingsService, readSettingsFile } from "@/lib/server/settings";

const envFor = (dataDir: string) => ({
  mqttUrl: "mqtt://127.0.0.1:1883",
  schoolTimezone: "Africa/Tunis",
  initialPriceMicroEurosPerKwh: 250_000,
  dataDir,
});
const tempDir = (): string => mkdtempSync(path.join(tmpdir(), "ragnarok-settings-"));

describe("settings persistence", () => {
  test("first run uses env defaults; an update is saved to disk", async () => {
    const dir = tempDir();
    const service = createSettingsService(envFor(dir));
    expect(service.get().tariffs[0].microEurosPerKwh).toBe(250_000);
    const saved = await service.update({ newPriceMicroEurosPerKwh: 300_000 }, Date.parse("2026-12-03T10:00:00Z"));
    const onDisk = readSettingsFile(path.join(dir, "settings.json"));
    expect(onDisk).toEqual({ kind: "ok", settings: saved });
    expect(saved.tariffs).toHaveLength(2);
  });

  test("an unreadable file is never overwritten, and memory stays unchanged", async () => {
    const dir = tempDir();
    const file = path.join(dir, "settings.json");
    writeFileSync(file, "{ not json");
    const service = createSettingsService(envFor(dir));
    const before = service.get();
    await expect(service.update({ tempAlertC: 70 }, 0)).rejects.toBeInstanceOf(SettingsSaveError);
    expect(readFileSync(file, "utf8")).toBe("{ not json");
    expect(service.get()).toBe(before);
  });

  test("a failed write is refused (fails closed) and memory stays unchanged", async () => {
    const dir = tempDir();
    chmodSync(dir, 0o500); // readable (no settings.json yet: first run), not writable
    const service = createSettingsService(envFor(dir));
    const before = service.get();
    await expect(service.update({ tempAlertC: 70 }, 0)).rejects.toBeInstanceOf(SettingsSaveError);
    expect(service.get()).toBe(before);
    chmodSync(dir, 0o700);
  });
});
