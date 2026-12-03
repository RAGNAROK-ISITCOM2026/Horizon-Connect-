// Energy and cost arithmetic, pure. Energy is integer milli-joules: integer watts × integer
// milliseconds = mJ exactly, so integration never rounds. Cost is integer µ€ computed with BigInt
// (a day of energy in mJ × a price in µ€/kWh exceeds 2^53) and rounded once, at the end.

import type { Tariff } from "@/lib/contract";

export const MILLIJOULES_PER_WH = 3_600_000;
const MILLIJOULES_PER_KWH = BigInt(MILLIJOULES_PER_WH * 1000);

/**
 * How long the previous reading of a PC is held, in ms. A gap longer than `capMs` counts only
 * `capMs`: a PC that went silent (crash, network) does not keep accumulating its last watts.
 * 0 when the readings are not in order.
 */
export function heldDurationMs(previousAtMs: number, atMs: number, capMs: number): number {
  return Math.max(0, Math.min(atMs - previousAtMs, capMs));
}

export interface BucketPiece {
  readonly startMs: number;
  readonly durationMs: number;
}

/** Splits [startMs, startMs + durationMs) at bucket boundaries, so each bucket gets its exact share. */
export function splitAtBuckets(startMs: number, durationMs: number, bucketMs: number): BucketPiece[] {
  const pieces: BucketPiece[] = [];
  let cursor = startMs;
  const endMs = startMs + durationMs;
  while (cursor < endMs) {
    const bucketEnd = (Math.floor(cursor / bucketMs) + 1) * bucketMs;
    const pieceEnd = Math.min(bucketEnd, endMs);
    pieces.push({ startMs: cursor, durationMs: pieceEnd - cursor });
    cursor = pieceEnd;
  }
  return pieces;
}

export function millijoulesToWh(millijoules: number): number {
  return Math.round(millijoules / MILLIJOULES_PER_WH);
}

export interface TariffPeriod {
  readonly startMs: number;
  readonly endMs: number;
  readonly microEurosPerKwh: number;
}

/**
 * The prices in force over [fromMs, toMs), in order. The price at time t is the last tariff with
 * effectiveFrom <= t; before the first tariff, the first one applies (there is no "free" period).
 */
export function tariffPeriods(tariffs: readonly Tariff[], fromMs: number, toMs: number): TariffPeriod[] {
  const periods: TariffPeriod[] = [];
  for (let i = 0; i < tariffs.length; i++) {
    const startMs = i === 0 ? -Infinity : Date.parse(tariffs[i].effectiveFrom);
    const endMs = i + 1 < tariffs.length ? Date.parse(tariffs[i + 1].effectiveFrom) : Infinity;
    const start = Math.max(startMs, fromMs);
    const end = Math.min(endMs, toMs);
    if (start < end) periods.push({ startMs: start, endMs: end, microEurosPerKwh: tariffs[i].microEurosPerKwh });
  }
  return periods;
}

export interface PricedEnergy {
  readonly millijoules: number;
  readonly microEurosPerKwh: number;
}

/** Σ energy × price, rounded half up once to whole µ€. Exact for any realistic total. */
export function costMicroEuros(parts: readonly PricedEnergy[]): number {
  let numerator = BigInt(0);
  for (const part of parts) {
    numerator += BigInt(Math.round(part.millijoules)) * BigInt(part.microEurosPerKwh);
  }
  return Number((numerator + MILLIJOULES_PER_KWH / BigInt(2)) / MILLIJOULES_PER_KWH);
}
