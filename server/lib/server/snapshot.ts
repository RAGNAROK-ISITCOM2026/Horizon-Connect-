// Assembles GET /api/snapshot (and each SSE event) from the store, the settings and the alert rules.

import type { History, Snapshot } from "@/lib/contract";
import { computeAlerts, nightInProgressStart } from "@/lib/server/alerts";
import { getServerState } from "@/lib/server/state";
import { currentOrLastNight } from "@/lib/server/time";

export function buildSnapshot(nowMs: number, isBrokerConnected: boolean): Snapshot {
  const { store, settings: settingsService } = getServerState();
  const settings = settingsService.get();
  const lastNight = currentOrLastNight(nowMs, settings.timezone, settings);
  const nightStartMs = nightInProgressStart(nowMs, settings, lastNight?.startMs ?? null);
  return {
    at: new Date(nowMs).toISOString(),
    pcs: store.pcStates(nowMs, settings.timezone),
    totals: store.totals(nowMs, settings),
    alerts: computeAlerts(store.allRecords(), { nowMs, settings, nightStartMs }).filter(
      // Broker down: every PC goes silent for one reason, already shown by isBrokerConnected.
      (alert) => isBrokerConnected || alert.kind !== "stale",
    ),
    settings,
    isBrokerConnected,
  };
}

export function buildHistory(minutes: number, nowMs: number): History {
  return getServerState().store.history(minutes, nowMs);
}
