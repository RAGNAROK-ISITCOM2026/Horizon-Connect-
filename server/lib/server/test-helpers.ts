// Shared builders for the backend tests (not imported by application code).

import type { Settings, TelemetryMessage } from "@/lib/contract";
import { defaultSettings } from "@/lib/server/settings-validation";

export function reading(atMs: number, overrides: Partial<TelemetryMessage> = {}): TelemetryMessage {
  return {
    pcId: "labo-a-pc1",
    roomId: "labo-a",
    at: new Date(atMs).toISOString(),
    isOn: true,
    cpuPercent: 20,
    tempC: 45,
    watts: 100,
    idleSeconds: 3,
    ...overrides,
  };
}

export function settingsFor(timezone: string, overrides: Partial<Settings> = {}): Settings {
  return { ...defaultSettings(timezone, 250_000), ...overrides };
}
