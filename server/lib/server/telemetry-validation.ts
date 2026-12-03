// Edge validation of one MQTT payload into a TelemetryMessage (CLAUDE.md §3.6): everything past this
// function receives typed, range-checked values, or nothing.

import { SCHOOL, type TelemetryMessage } from "@/lib/contract";

/** A reading dated further ahead than this is refused: one future `at` would make every correct
 *  reading after it look out of order. Covers ordinary clock drift between PCs and the server. */
export const MAX_FUTURE_SKEW_MS = 60_000;
/** Bounds of a plausible PC reading; outside them the sensor or the agent is wrong. */
const MAX_WATTS = 2000;
const MIN_TEMP_C = -20;
const MAX_TEMP_C = 150;

export type ParseResult = { readonly ok: true; readonly value: TelemetryMessage } | { readonly ok: false; readonly reason: string };

const KNOWN_PCS = new Map<string, string>(SCHOOL.flatMap((r) => r.pcIds.map((pc): [string, string] => [pc, r.id])));

function fail(reason: string): ParseResult {
  return { ok: false, reason };
}

function isNullableNumberIn(value: unknown, min: number, max: number, integer: boolean): boolean {
  if (value === null) return true;
  if (typeof value !== "number" || !Number.isFinite(value)) return false;
  if (integer && !Number.isInteger(value)) return false;
  return value >= min && value <= max;
}

function checkIdentity(o: Record<string, unknown>, topic: { roomId: string; pcId: string }): string | null {
  if (typeof o.pcId !== "string" || typeof o.roomId !== "string") return "pcId/roomId missing";
  if (KNOWN_PCS.get(o.pcId) !== o.roomId) return `unknown PC ${o.roomId}/${o.pcId}`;
  if (o.pcId !== topic.pcId || o.roomId !== topic.roomId) return "payload pcId/roomId differ from the topic";
  return null;
}

function checkReading(o: Record<string, unknown>): string | null {
  if (typeof o.isOn !== "boolean") return "isOn must be a boolean";
  if (!isNullableNumberIn(o.cpuPercent, 0, 100, false)) return "cpuPercent must be 0-100 or null";
  if (!isNullableNumberIn(o.tempC, MIN_TEMP_C, MAX_TEMP_C, true)) return "tempC must be an integer or null";
  if (!isNullableNumberIn(o.idleSeconds, 0, Number.MAX_SAFE_INTEGER, false)) return "idleSeconds must be >= 0 or null";
  if (typeof o.watts !== "number" || !Number.isInteger(o.watts) || o.watts < 0 || o.watts > MAX_WATTS) {
    return `watts must be an integer from 0 to ${MAX_WATTS}`;
  }
  if (!o.isOn && o.watts !== 0) return "watts must be 0 when isOn is false";
  return null;
}

function checkAt(at: unknown, nowMs: number): string | null {
  if (typeof at !== "string") return "at must be an ISO string";
  const atMs = Date.parse(at);
  if (Number.isNaN(atMs)) return "at is not a valid date";
  if (atMs > nowMs + MAX_FUTURE_SKEW_MS) return "at is in the future";
  return null;
}

/** "ragnarok/v1/<room>/<pc>/telemetry" -> ids, or null. The subscription filter guarantees the shape. */
export function parseTelemetryTopic(topic: string): { roomId: string; pcId: string } | null {
  const parts = topic.split("/");
  if (parts.length !== 5 || parts[4] !== "telemetry") return null;
  return { roomId: parts[2], pcId: parts[3] };
}

export function parseTelemetry(topic: string, payload: string, nowMs: number): ParseResult {
  const ids = parseTelemetryTopic(topic);
  if (!ids) return fail("unexpected topic");
  let raw: unknown;
  try {
    raw = JSON.parse(payload);
  } catch {
    // Fails CLOSED: the message is dropped and counted by the caller.
    return fail("payload is not JSON");
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return fail("payload is not an object");
  const o = raw as Record<string, unknown>;
  const problem = checkIdentity(o, ids) ?? checkReading(o) ?? checkAt(o.at, nowMs);
  if (problem) return fail(problem);
  const isOn = o.isOn as boolean;
  return {
    ok: true,
    value: {
      pcId: o.pcId as string,
      roomId: o.roomId as string,
      at: new Date(Date.parse(o.at as string)).toISOString(),
      isOn,
      // An off PC has no load or temperature, whatever the agent sent.
      cpuPercent: isOn ? (o.cpuPercent as number | null) : null,
      tempC: isOn ? (o.tempC as number | null) : null,
      watts: o.watts as number,
      idleSeconds: o.idleSeconds as number | null,
    },
  };
}
