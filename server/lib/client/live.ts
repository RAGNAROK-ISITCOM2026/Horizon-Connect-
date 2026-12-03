"use client";
// The live feed: one EventSource on /api/stream for the whole page. Each "snapshot" event replaces the
// snapshot store and appends to a short per-PC trail (the detail panel's sparkline). React never holds the
// connection: <LiveFeed/> starts it in an effect and stops it on unmount.
import { STREAM_EVENT, STREAM_EVERY_MS, type Snapshot } from "@/lib/contract";
import { createStore } from "@/lib/client/store";

export type ConnectionState = "connecting" | "live" | "reconnecting";

export interface TrailSample {
  readonly at: number;
  readonly cpu: number | null;
  readonly watts: number;
  readonly tempC: number | null;
}

/** 150 samples × 2 s = the last 5 minutes of each PC. */
export const TRAIL_LENGTH = 150;
/** Three missed events: the stream is considered silent and the LED says "reconnexion". */
const SILENCE_MS = STREAM_EVERY_MS * 3 + 500;
const RETRY_MIN_MS = 2_000;
const RETRY_MAX_MS = 30_000;
const STREAM_URL = "/api/stream";

export const snapshotStore = createStore<Snapshot | null>(null);
export const connectionStore = createStore<ConnectionState>("connecting");
export const trailStore = createStore<ReadonlyMap<string, readonly TrailSample[]>>(new Map());

/** Validates the edge: a payload without the fields every panel reads is dropped, never half-rendered. */
function parseSnapshot(raw: string): Snapshot | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
  if (typeof data !== "object" || data === null) return null;
  const s = data as Partial<Snapshot>;
  const isValid =
    typeof s.at === "string" && Array.isArray(s.pcs) && Array.isArray(s.alerts) &&
    typeof s.totals === "object" && s.totals !== null && typeof s.settings === "object" && s.settings !== null &&
    Array.isArray(s.settings.tariffs) && typeof s.isBrokerConnected === "boolean";
  return isValid ? (data as Snapshot) : null;
}

function appendTrail(snapshot: Snapshot): void {
  const at = Date.parse(snapshot.at);
  const next = new Map(trailStore.get());
  for (const pc of snapshot.pcs) {
    const previous = next.get(pc.pcId) ?? [];
    const sample: TrailSample = { at, cpu: pc.isOn ? pc.cpuPercent : null, watts: pc.watts, tempC: pc.isOn ? pc.tempC : null };
    next.set(pc.pcId, [...previous.slice(-(TRAIL_LENGTH - 1)), sample]);
  }
  trailStore.set(next);
}

/** Opens the stream; returns the function that closes it. Safe to call once per mounted page. */
export function startLiveFeed(): () => void {
  let source: EventSource | null = null;
  let retryMs = RETRY_MIN_MS;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let lastEventAt = Date.now();

  const onSnapshot = (event: MessageEvent<string>): void => {
    // A malformed event fails CLOSED for that event: the last good snapshot stays on screen.
    const snapshot = parseSnapshot(event.data);
    if (!snapshot) return;
    lastEventAt = Date.now();
    retryMs = RETRY_MIN_MS;
    connectionStore.set("live");
    snapshotStore.set(snapshot);
    appendTrail(snapshot);
  };

  const open = (): void => {
    source = new EventSource(STREAM_URL);
    source.addEventListener(STREAM_EVENT, onSnapshot as EventListener);
    source.onerror = () => {
      connectionStore.set("reconnecting");
      // CONNECTING: the browser retries by itself. CLOSED (HTTP error, wrong type): we retry, backing off.
      if (source?.readyState !== EventSource.CLOSED) return;
      source.close();
      retryTimer = setTimeout(open, retryMs);
      retryMs = Math.min(RETRY_MAX_MS, retryMs * 2);
    };
  };

  open();
  const watchdog = setInterval(() => {
    if (connectionStore.get() === "live" && Date.now() - lastEventAt > SILENCE_MS) connectionStore.set("reconnecting");
  }, STREAM_EVERY_MS);

  return () => {
    clearInterval(watchdog);
    clearTimeout(retryTimer);
    source?.close();
  };
}
