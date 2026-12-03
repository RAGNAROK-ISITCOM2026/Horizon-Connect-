// Live telemetry of every PC of the school, in memory (bounded: fixed rings per PC). Lost on restart
// by design for now: the fake agents' --history refills the last 24 h.

import {
  PUBLISH_EVERY_MS,
  SCHOOL,
  STALE_AFTER_MS,
  pcLabel,
  type History,
  type HistoryPoint,
  type PcState,
  type Settings,
  type TelemetryMessage,
  type Totals,
} from "@/lib/contract";
import { costMicroEuros, millijoulesToWh, tariffPeriods } from "@/lib/server/energy";
import {
  createPcRecord,
  ingestReading,
  type AlertThresholds,
  type IngestOutcome,
  type PcRecord,
} from "@/lib/server/pc-tracker";
import { HOUR_MS, MINUTE_MS, currentOrLastNight, startOfLocalDayMs, type TimeWindow } from "@/lib/server/time";

/** Longest gap a reading is held for (see heldDurationMs): three missed publishes. */
export const GAP_CAP_MS = 3 * PUBLISH_EVERY_MS;
export const HISTORY_MAX_MINUTES = 1440;
const HISTORY_HOURS = 24;

const round = (value: number, decimals: number): number => Math.round(value * 10 ** decimals) / 10 ** decimals;

export interface EnergyAndCost {
  readonly energyWh: number;
  readonly costMicroEuros: number;
}

export class TelemetryStore {
  private readonly records: ReadonlyMap<string, PcRecord>;

  constructor(private readonly gapCapMs: number = GAP_CAP_MS) {
    this.records = new Map(
      SCHOOL.flatMap((room) => room.pcIds.map((pcId): [string, PcRecord] => [pcId, createPcRecord(pcId, room.id, pcLabel(pcId))])),
    );
  }

  ingest(message: TelemetryMessage, thresholds: AlertThresholds): IngestOutcome | "unknown_pc" {
    const record = this.records.get(message.pcId);
    if (!record) return "unknown_pc";
    return ingestReading(record, message, thresholds, this.gapCapMs);
  }

  allRecords(): readonly PcRecord[] {
    return [...this.records.values()];
  }

  private isFresh(record: PcRecord, nowMs: number): boolean {
    return record.lastAtMs !== null && nowMs - record.lastAtMs <= STALE_AFTER_MS;
  }

  pcStates(nowMs: number, timeZone: string): PcState[] {
    const dayStartMs = startOfLocalDayMs(nowMs, timeZone);
    return this.allRecords().map((record) => {
      const last = record.last;
      return {
        pcId: record.pcId,
        roomId: record.roomId,
        name: record.name,
        isOn: last?.isOn ?? false,
        cpuPercent: last?.cpuPercent ?? null,
        tempC: last?.tempC ?? null,
        watts: last?.watts ?? 0,
        idleSeconds: last?.idleSeconds ?? null,
        lastSeen: last?.at ?? null,
        isStale: !this.isFresh(record, nowMs),
        energyTodayWh: millijoulesToWh(record.usage.sum(dayStartMs, nowMs + 1, "energyMj")),
      };
    });
  }

  /** Energy of all PCs over the minute buckets starting in [window.startMs, window.endMs), priced per segment. */
  energyAndCost(window: TimeWindow, settings: Settings): EnergyAndCost {
    const totalIn = (fromMs: number, toMs: number): number =>
      this.allRecords().reduce((sum, r) => sum + r.usage.sum(fromMs, toMs, "energyMj"), 0);
    const priced = tariffPeriods(settings.tariffs, window.startMs, window.endMs).map((period) => ({
      millijoules: totalIn(period.startMs, period.endMs),
      microEurosPerKwh: period.microEurosPerKwh,
    }));
    const millijoules = priced.reduce((sum, p) => sum + p.millijoules, 0);
    return { energyWh: millijoulesToWh(millijoules), costMicroEuros: costMicroEuros(priced) };
  }

  totals(nowMs: number, settings: Settings): Totals {
    const fresh = this.allRecords().filter((r) => this.isFresh(r, nowMs) && r.last?.isOn);
    const today = this.energyAndCost({ startMs: startOfLocalDayMs(nowMs, settings.timezone), endMs: nowMs + 1 }, settings);
    const night = currentOrLastNight(nowMs, settings.timezone, settings);
    const nightUsage = night
      ? this.energyAndCost({ startMs: night.startMs, endMs: Math.min(night.endMs, nowMs + 1) }, settings)
      : { energyWh: 0, costMicroEuros: 0 };
    return {
      watts: fresh.reduce((sum, r) => sum + (r.last?.watts ?? 0), 0),
      pcsOn: fresh.length,
      pcsTotal: this.records.size,
      energyTodayWh: today.energyWh,
      costTodayMicroEuros: today.costMicroEuros,
      energyNightWh: nightUsage.energyWh,
      costNightMicroEuros: nightUsage.costMicroEuros,
    };
  }

  /** One point per COMPLETED minute that has data (the live value is in the snapshot). */
  private historyPoint(startMs: number): HistoryPoint | null {
    let watts = 0;
    let pcsOn = 0;
    let hasData = false;
    for (const record of this.records.values()) {
      const covered = record.usage.get(startMs, "coveredMs");
      if (covered <= 0) continue;
      // Averages over the part of the minute each PC was observed: a PC first heard of at :30 is
      // not counted as off for the first half of the minute.
      watts += record.usage.get(startMs, "energyMj") / covered;
      pcsOn += record.usage.get(startMs, "onMs") / covered;
      hasData = true;
    }
    return hasData ? { at: new Date(startMs).toISOString(), watts: Math.round(watts), pcsOn: round(pcsOn, 2) } : null;
  }

  history(minutes: number, nowMs: number): History {
    const currentMinute = Math.floor(nowMs / MINUTE_MS) * MINUTE_MS;
    const points: HistoryPoint[] = [];
    for (let i = minutes; i >= 1; i--) {
      const point = this.historyPoint(currentMinute - i * MINUTE_MS);
      if (point) points.push(point);
    }
    const currentHour = Math.floor(nowMs / HOUR_MS) * HOUR_MS;
    const cpuByHour = this.allRecords().map((record) => ({
      pcId: record.pcId,
      hourly: Array.from({ length: HISTORY_HOURS }, (_, index) => {
        const start = currentHour - (HISTORY_HOURS - 1 - index) * HOUR_MS;
        const samples = record.cpuHours.get(start, "cpuSamples");
        return samples > 0 ? round(record.cpuHours.get(start, "cpuSum") / samples, 1) : null;
      }),
    }));
    return { stepSeconds: MINUTE_MS / 1000, points, cpuByHour };
  }
}
