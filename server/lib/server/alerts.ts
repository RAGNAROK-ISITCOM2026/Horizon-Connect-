// Alert rules, pure: derived on every snapshot from the tracked state of each PC, so an alert
// disappears by itself when its condition ends. Ids are "<kind>:<pcId>", stable while it lasts.

import { SCHOOL, STALE_AFTER_MS, type Alert, type AlertKind, type Settings } from "@/lib/contract";
import type { PcRecord } from "@/lib/server/pc-tracker";
import { isNightHour, zonedParts } from "@/lib/server/time";

/** A CPU at or above the threshold for less than this is a normal burst, not an alert. */
export const CPU_SUSTAIN_MS = 60_000;

const KIND_ORDER: readonly AlertKind[] = ["hot", "cpu", "stale", "night_on"];
const ROOM_NAMES = new Map(SCHOOL.map((r) => [r.id, r.name]));

function label(record: PcRecord): string {
  return `${ROOM_NAMES.get(record.roomId) ?? record.roomId} · ${record.name}`;
}

function alert(kind: AlertKind, record: PcRecord, sinceMs: number, message: string): Alert {
  return { id: `${kind}:${record.pcId}`, kind, pcId: record.pcId, since: new Date(sinceMs).toISOString(), message };
}

export interface AlertContext {
  readonly nowMs: number;
  readonly settings: Settings;
  /** Start of the night in progress, null when it is not night now. */
  readonly nightStartMs: number | null;
}

function liveAlerts(record: PcRecord, ctx: AlertContext): Alert[] {
  const found: Alert[] = [];
  const last = record.last;
  if (!last?.isOn || record.lastAtMs === null) return found;
  const name = label(record);
  if (record.hotSinceMs !== null) {
    found.push(
      alert("hot", record, record.hotSinceMs, `${name} chauffe : ${last.tempC} °C (seuil ${ctx.settings.tempAlertC} °C).`),
    );
  }
  if (record.cpuHighSinceMs !== null && record.lastAtMs - record.cpuHighSinceMs >= CPU_SUSTAIN_MS) {
    const cpu = Math.round(last.cpuPercent ?? 0);
    found.push(
      alert("cpu", record, record.cpuHighSinceMs, `${name} : processeur à ${cpu} % depuis plus d'une minute.`),
    );
  }
  if (ctx.nightStartMs !== null && record.onSinceMs !== null) {
    const since = Math.max(record.onSinceMs, ctx.nightStartMs);
    found.push(alert("night_on", record, since, `${name} est resté allumé pendant la nuit.`));
  }
  return found;
}

function alertsFor(record: PcRecord, ctx: AlertContext): Alert[] {
  if (record.lastAtMs === null) return [];
  if (ctx.nowMs - record.lastAtMs <= STALE_AFTER_MS) return liveAlerts(record, ctx);
  // Silence after an "off" reading is what a PC shutting down looks like; only a PC last seen ON
  // that stops talking (crash, network, agent stopped) is worth an alert.
  if (!record.last?.isOn) return [];
  return [alert("stale", record, record.lastAtMs, `${label(record)} ne donne plus de nouvelles (allumé au dernier relevé).`)];
}

export function computeAlerts(records: readonly PcRecord[], ctx: AlertContext): Alert[] {
  return records
    .flatMap((record) => alertsFor(record, ctx))
    .sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.pcId.localeCompare(b.pcId));
}

/** Start of the night in progress at nowMs (school time), or null outside the night hours. */
export function nightInProgressStart(nowMs: number, settings: Settings, lastNightStartMs: number | null): number | null {
  return isNightHour(zonedParts(nowMs, settings.timezone).hour, settings) ? lastNightStartMs : null;
}
