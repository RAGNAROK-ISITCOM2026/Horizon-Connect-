// State of one PC: its latest reading, the minute buckets of its energy, and the start of each
// condition an alert is raised for. Fed in reading order by TelemetryStore.ingest.

import type { TelemetryMessage } from "@/lib/contract";
import { BucketRing } from "@/lib/server/bucket-ring";
import { heldDurationMs, splitAtBuckets } from "@/lib/server/energy";
import { HOUR_MS, MINUTE_MS } from "@/lib/server/time";

/** 26 h of minutes: today (up to 25 h on a DST day) and the most recent night both fit in it. */
export const USAGE_SLOTS = 26 * 60;
/** 24 h shown, plus one so the oldest shown hour is never overwritten by the current one. */
export const CPU_HOUR_SLOTS = 25;

export type UsageField = "energyMj" | "onMs" | "coveredMs";
export type CpuField = "cpuSum" | "cpuSamples";

export interface AlertThresholds {
  readonly tempAlertC: number;
  readonly cpuAlertPercent: number;
}

export interface PcRecord {
  readonly pcId: string;
  readonly roomId: string;
  readonly name: string;
  last: TelemetryMessage | null;
  lastAtMs: number | null;
  /** Start of the current uninterrupted on period, null when off. */
  onSinceMs: number | null;
  /** Start of the current run of readings at or above the threshold, null when below. */
  hotSinceMs: number | null;
  cpuHighSinceMs: number | null;
  /** Per minute: energy (mJ), time on (ms), time covered by any reading (ms). */
  readonly usage: BucketRing<UsageField>;
  /** Per hour: sum and count of CPU % samples while on. */
  readonly cpuHours: BucketRing<CpuField>;
}

export function createPcRecord(pcId: string, roomId: string, name: string): PcRecord {
  return {
    pcId,
    roomId,
    name,
    last: null,
    lastAtMs: null,
    onSinceMs: null,
    hotSinceMs: null,
    cpuHighSinceMs: null,
    usage: new BucketRing<UsageField>(USAGE_SLOTS, MINUTE_MS, ["energyMj", "onMs", "coveredMs"]),
    cpuHours: new BucketRing<CpuField>(CPU_HOUR_SLOTS, HOUR_MS, ["cpuSum", "cpuSamples"]),
  };
}

/** Sample-and-hold: the previous reading is taken as true until this one, for at most capMs. */
function integratePrevious(record: PcRecord, atMs: number, capMs: number): void {
  const previous = record.last;
  if (!previous || record.lastAtMs === null) return;
  const held = heldDurationMs(record.lastAtMs, atMs, capMs);
  for (const piece of splitAtBuckets(record.lastAtMs, held, MINUTE_MS)) {
    record.usage.add(piece.startMs, "coveredMs", piece.durationMs);
    if (!previous.isOn) continue;
    record.usage.add(piece.startMs, "onMs", piece.durationMs);
    record.usage.add(piece.startMs, "energyMj", previous.watts * piece.durationMs);
  }
}

function sinceWhile(condition: boolean, currentSince: number | null, atMs: number): number | null {
  if (!condition) return null;
  return currentSince ?? atMs;
}

function trackConditions(record: PcRecord, message: TelemetryMessage, atMs: number, thresholds: AlertThresholds): void {
  const { isOn, tempC, cpuPercent } = message;
  record.onSinceMs = sinceWhile(isOn, record.onSinceMs, atMs);
  record.hotSinceMs = sinceWhile(isOn && tempC !== null && tempC >= thresholds.tempAlertC, record.hotSinceMs, atMs);
  record.cpuHighSinceMs = sinceWhile(
    isOn && cpuPercent !== null && cpuPercent >= thresholds.cpuAlertPercent,
    record.cpuHighSinceMs,
    atMs,
  );
}

export type IngestOutcome = "accepted" | "out_of_order";

/** Readings must arrive in `at` order per PC; an older or duplicate one is ignored. */
export function ingestReading(
  record: PcRecord,
  message: TelemetryMessage,
  thresholds: AlertThresholds,
  capMs: number,
): IngestOutcome {
  const atMs = Date.parse(message.at);
  if (record.lastAtMs !== null && atMs <= record.lastAtMs) return "out_of_order";
  integratePrevious(record, atMs, capMs);
  if (record.lastAtMs !== null && atMs - record.lastAtMs > capMs) {
    // A silence longer than the cap breaks continuity: we cannot claim the PC stayed on (or hot).
    record.onSinceMs = record.hotSinceMs = record.cpuHighSinceMs = null;
  }
  if (message.isOn && message.cpuPercent !== null) {
    record.cpuHours.add(atMs, "cpuSum", message.cpuPercent);
    record.cpuHours.add(atMs, "cpuSamples", 1);
  }
  trackConditions(record, message, atMs, thresholds);
  record.last = message;
  record.lastAtMs = atMs;
  return "accepted";
}
