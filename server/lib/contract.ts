// The contract between the three parts of the server, and its single owner:
//   fake agents (scripts/) --MQTT--> backend (lib/mqtt, app/api) --HTTP/SSE--> dashboard (app, components).
// Change a shape here first; every part imports it from here and nowhere else.
//
// Units: watts and Wh are integers (estimates, see TelemetryMessage.watts). Money is an integer in
// micro-euros (µ€, 1 € = 1 000 000 µ€): never a float in a money path (CLAUDE.md §3.6).
// Timestamps are ISO 8601 strings in UTC; "today" and the night hours are read in SCHOOL timezone
// (Settings.timezone).

// ───────── School ─────────
export interface RoomDef {
  readonly id: string;
  /** French label shown on the dashboard. */
  readonly name: string;
  readonly pcIds: readonly string[];
}

const room = (id: string, name: string, count: number): RoomDef => ({
  id,
  name,
  pcIds: Array.from({ length: count }, (_, i) => `${id}-pc${i + 1}`),
});

/** Same school as the website's demo (website/lib/school/geometry.ts, PCS_PER_ROOM): 18 PCs. */
export const SCHOOL: readonly RoomDef[] = [
  room("labo-a", "Labo A", 4),
  room("labo-b", "Labo B", 5),
  room("labo-c", "Labo C", 4),
  room("cdi", "CDI", 3),
  room("administration", "Administration", 2),
];

/** "labo-b-pc3" -> "PC 3". */
export function pcLabel(pcId: string): string {
  return `PC ${pcId.slice(pcId.lastIndexOf("pc") + 2)}`;
}

// ───────── MQTT (fake agents → backend) ─────────
export const TOPIC_ROOT = "ragnarok/v1";
/** Subscription filter for every PC's telemetry. */
export const TELEMETRY_TOPIC_FILTER = `${TOPIC_ROOT}/+/+/telemetry`;
export const telemetryTopic = (roomId: string, pcId: string): string => `${TOPIC_ROOT}/${roomId}/${pcId}/telemetry`;
/** Fake agents publish every this many ms; a PC silent for STALE_AFTER_MS is shown as "no data". */
export const PUBLISH_EVERY_MS = 2000;
export const STALE_AFTER_MS = 15000;

/** One message per PC per PUBLISH_EVERY_MS, JSON, QoS 0. */
export interface TelemetryMessage {
  readonly pcId: string;
  readonly roomId: string;
  /** When the reading was taken (ISO UTC). */
  readonly at: string;
  readonly isOn: boolean;
  /** 0-100, null when off or unknown. */
  readonly cpuPercent: number | null;
  /** °C, integer, null when off or unknown. */
  readonly tempC: number | null;
  /** Integer watts. ESTIMATED from CPU load, not measured (no power sensor yet): 0 when off. */
  readonly watts: number;
  /** Seconds since the last keyboard/mouse input, null when unknown. */
  readonly idleSeconds: number | null;
}

// ───────── Settings (dashboard ⇄ backend, persisted by the backend) ─────────
/** A price in force from `effectiveFrom`. Append-only: a new price is a new entry, never an edit, so
 *  past costs stay computed with the price of their time (CLAUDE.md §6.3). */
export interface Tariff {
  readonly effectiveFrom: string;
  readonly microEurosPerKwh: number;
}

export interface Settings {
  /** Oldest first; the one in force at time t is the last with effectiveFrom <= t. Never empty. */
  readonly tariffs: readonly Tariff[];
  /** IANA timezone of the school, e.g. "Africa/Tunis". */
  readonly timezone: string;
  /** Night = from nightStartHour (inclusive) to nightEndHour (exclusive), school time, 0-23. */
  readonly nightStartHour: number;
  readonly nightEndHour: number;
  /** Alert when a PC is at or above this temperature. */
  readonly tempAlertC: number;
  /** Alert when a PC's CPU stays at or above this. */
  readonly cpuAlertPercent: number;
  /** Used by the fake agents' estimate: watts of an idle PC, and extra watts at 100 % CPU. */
  readonly idleWatts: number;
  readonly fullLoadExtraWatts: number;
}

/** PUT /api/settings body: every field optional; `newPriceMicroEurosPerKwh` appends a tariff from now. */
export interface SettingsUpdate {
  readonly timezone?: string;
  readonly nightStartHour?: number;
  readonly nightEndHour?: number;
  readonly tempAlertC?: number;
  readonly cpuAlertPercent?: number;
  readonly idleWatts?: number;
  readonly fullLoadExtraWatts?: number;
  readonly newPriceMicroEurosPerKwh?: number;
}

// ───────── API (backend → dashboard) ─────────
export interface PcState {
  readonly pcId: string;
  readonly roomId: string;
  readonly name: string;
  readonly isOn: boolean;
  readonly cpuPercent: number | null;
  readonly tempC: number | null;
  readonly watts: number;
  readonly idleSeconds: number | null;
  /** ISO UTC of the last message, null if none since the server started. */
  readonly lastSeen: string | null;
  /** No message for STALE_AFTER_MS: the values are the last known ones. */
  readonly isStale: boolean;
  /** Energy used today (school time), Wh. */
  readonly energyTodayWh: number;
}

export type AlertKind = "hot" | "cpu" | "night_on" | "stale";

export interface Alert {
  /** Stable while the condition lasts, e.g. "hot:labo-a-pc2". */
  readonly id: string;
  readonly kind: AlertKind;
  readonly pcId: string;
  readonly since: string;
  /** French, ready to show. */
  readonly message: string;
}

export interface Totals {
  readonly watts: number;
  readonly pcsOn: number;
  readonly pcsTotal: number;
  readonly energyTodayWh: number;
  readonly costTodayMicroEuros: number;
  /** Energy used during tonight's/last night's night hours, Wh: the waste Ragnarok targets. */
  readonly energyNightWh: number;
  readonly costNightMicroEuros: number;
}

/** GET /api/snapshot, and the payload of every "snapshot" event of GET /api/stream. */
export interface Snapshot {
  readonly at: string;
  readonly pcs: readonly PcState[];
  readonly totals: Totals;
  readonly alerts: readonly Alert[];
  readonly settings: Settings;
  /** False while the backend can't reach the MQTT broker: the dashboard says so. */
  readonly isBrokerConnected: boolean;
}

export interface HistoryPoint {
  /** Start of the bucket, ISO UTC. */
  readonly at: string;
  /** Average total watts over the bucket. */
  readonly watts: number;
  /** Average number of PCs on. */
  readonly pcsOn: number;
}

/** GET /api/history?minutes=N (1..1440, default 1440). */
export interface History {
  readonly stepSeconds: number;
  readonly points: readonly HistoryPoint[];
  /** Per PC, average CPU % per hour of the last 24 h (index 0 = oldest hour), null = no data or off. */
  readonly cpuByHour: readonly { readonly pcId: string; readonly hourly: readonly (number | null)[] }[];
}

/** Server-Sent Events of GET /api/stream: event name "snapshot", data = Snapshot JSON. */
export const STREAM_EVENT = "snapshot";
export const STREAM_EVERY_MS = 2000;
