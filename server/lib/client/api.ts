"use client";
// The dashboard's two request/response calls: the 24 h history (polled every minute) and the settings.
// Relative URLs only: the dashboard is served by the same Next.js server as the API (no host in code).
import type { History, Settings, SettingsUpdate } from "@/lib/contract";
import { createStore } from "@/lib/client/store";

const HISTORY_URL = "/api/history?minutes=1440";
const SETTINGS_URL = "/api/settings";
export const HISTORY_EVERY_MS = 60_000;

export type HistoryState =
  | { readonly status: "loading" }
  | { readonly status: "ready"; readonly history: History; readonly fetchedAt: number }
  | { readonly status: "error"; readonly history: History | null };

export const historyStore = createStore<HistoryState>({ status: "loading" });

function isHistory(data: unknown): data is History {
  if (typeof data !== "object" || data === null) return false;
  const h = data as Partial<History>;
  return typeof h.stepSeconds === "number" && Array.isArray(h.points) && Array.isArray(h.cpuByHour);
}

async function fetchHistory(): Promise<void> {
  const previous = historyStore.get();
  const kept = previous.status === "ready" ? previous.history : previous.status === "error" ? previous.history : null;
  try {
    const response = await fetch(HISTORY_URL, { cache: "no-store" });
    const data: unknown = response.ok ? await response.json() : null;
    if (!isHistory(data)) throw new Error(`GET ${HISTORY_URL} answered ${response.status} without a History`);
    historyStore.set({ status: "ready", history: data, fetchedAt: Date.now() });
  } catch (error) {
    // Fails OPEN: the charts keep the last good day and say the refresh failed; the next poll retries.
    console.warn("Historique indisponible", error instanceof Error ? error.message : error);
    historyStore.set({ status: "error", history: kept });
  }
}

/** Fetches now, then every minute; returns the stop function. */
export function startHistoryPolling(): () => void {
  void fetchHistory();
  const timer = setInterval(() => void fetchHistory(), HISTORY_EVERY_MS);
  return () => clearInterval(timer);
}

export type SaveResult = { readonly isSaved: true; readonly settings: Settings } | { readonly isSaved: false; readonly error: string };

const NETWORK_ERROR = "Le serveur ne répond pas. Vérifiez la connexion puis réessayez.";

/** GET /api/settings; null when it fails (the drawer then starts from the live snapshot's settings). */
export async function loadSettings(): Promise<Settings | null> {
  try {
    const response = await fetch(SETTINGS_URL, { cache: "no-store" });
    return response.ok ? ((await response.json()) as Settings) : null;
  } catch (error) {
    if (error instanceof TypeError) return null;
    throw error;
  }
}

/** PUT /api/settings. A 400 carries the backend's French message, shown as is. */
export async function saveSettings(update: SettingsUpdate): Promise<SaveResult> {
  let response: Response;
  try {
    response = await fetch(SETTINGS_URL, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(update) });
  } catch (error) {
    if (error instanceof TypeError) return { isSaved: false, error: NETWORK_ERROR };
    throw error;
  }
  const body: unknown = await response.json().catch(() => null);
  if (response.ok && body && typeof body === "object" && "tariffs" in body) return { isSaved: true, settings: body as Settings };
  const message = body && typeof body === "object" && "error" in body && typeof body.error === "string" ? body.error : null;
  return { isSaved: false, error: message ?? `Enregistrement refusé (erreur ${response.status}).` };
}
