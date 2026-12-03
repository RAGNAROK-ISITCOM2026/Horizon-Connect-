// The process-wide store and settings, kept on globalThis. Next.js may load this module more than once
// (instrumentation and route handlers are bundled separately, and dev hot reload re-evaluates
// modules); a module-level variable would then give the MQTT subscriber and the API different stores.

import { getEnv } from "@/lib/server/env";
import { createSettingsService, type SettingsService } from "@/lib/server/settings";
import { TelemetryStore } from "@/lib/server/store";

export interface ServerState {
  readonly store: TelemetryStore;
  readonly settings: SettingsService;
}

const KEY = Symbol.for("ragnarok.server.state");
type GlobalWithState = typeof globalThis & { [KEY]?: ServerState };

export function getServerState(): ServerState {
  const holder = globalThis as GlobalWithState;
  holder[KEY] ??= { store: new TelemetryStore(), settings: createSettingsService(getEnv()) };
  return holder[KEY];
}
