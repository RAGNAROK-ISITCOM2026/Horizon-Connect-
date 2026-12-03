// School-time arithmetic. Timestamps stay UTC milliseconds everywhere; only "which day" and "which
// hour" are read in the school's IANA timezone, through Intl (no timezone library is installed).

export const MINUTE_MS = 60_000;
export const HOUR_MS = 3_600_000;
export const DAY_MS = 86_400_000;

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    // Fails CLOSED: an unknown zone is reported as invalid, the caller refuses it.
    return false;
  }
}

export interface ZonedParts {
  readonly year: number;
  /** 1-12 */
  readonly month: number;
  readonly day: number;
  /** 0-23 */
  readonly hour: number;
  readonly minute: number;
  /** 0 = Sunday … 6 = Saturday */
  readonly weekday: number;
}

const formatters = new Map<string, Intl.DateTimeFormat>();
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      weekday: "short",
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

export function zonedParts(ms: number, timeZone: string): ZonedParts {
  const values: Record<string, string> = {};
  for (const part of formatterFor(timeZone).formatToParts(ms)) values[part.type] = part.value;
  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    hour: Number(values.hour),
    minute: Number(values.minute),
    weekday: WEEKDAYS.indexOf(values.weekday),
  };
}

/** Offset of the zone from UTC at `ms`, in ms (Africa/Tunis: +3 600 000). Minute precision. */
function offsetMs(ms: number, timeZone: string): number {
  const p = zonedParts(ms, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  return asUtc - Math.floor(ms / MINUTE_MS) * MINUTE_MS;
}

/** UTC ms of a school-local wall-clock time. `day` may overflow (32 = next month), like Date.UTC. */
export function localToUtcMs(local: { year: number; month: number; day: number; hour: number }, timeZone: string): number {
  const wall = Date.UTC(local.year, local.month - 1, local.day, local.hour);
  // Two passes: the offset at the first guess can differ from the offset at the answer near a DST change.
  const guess = wall - offsetMs(wall, timeZone);
  return wall - offsetMs(guess, timeZone);
}

/** UTC ms of the school-local midnight that starts the day containing `ms`. */
export function startOfLocalDayMs(ms: number, timeZone: string): number {
  const p = zonedParts(ms, timeZone);
  return localToUtcMs({ year: p.year, month: p.month, day: p.day, hour: 0 }, timeZone);
}

export interface NightHours {
  readonly nightStartHour: number;
  readonly nightEndHour: number;
}

/** Night = [start, end) in school hours; crosses midnight when start > end. start === end: no night. */
export function isNightHour(hour: number, night: NightHours): boolean {
  const { nightStartHour: start, nightEndHour: end } = night;
  if (start === end) return false;
  return start < end ? hour >= start && hour < end : hour >= start || hour < end;
}

export interface TimeWindow {
  readonly startMs: number;
  readonly endMs: number;
}

/**
 * The night in progress at `nowMs`, or the most recent one that has started (and so ended) before it.
 * The night that starts on school day D at nightStartHour ends at nightEndHour on D (or D+1 when it
 * crosses midnight). Null when start === end (night disabled).
 */
export function currentOrLastNight(nowMs: number, timeZone: string, night: NightHours): TimeWindow | null {
  const { nightStartHour: start, nightEndHour: end } = night;
  if (start === end) return null;
  const today = zonedParts(nowMs, timeZone);
  for (const dayOffset of [0, -1]) {
    const day = { year: today.year, month: today.month, day: today.day + dayOffset };
    const startMs = localToUtcMs({ ...day, hour: start }, timeZone);
    if (startMs > nowMs) continue;
    const endMs = localToUtcMs({ ...day, day: day.day + (start > end ? 1 : 0), hour: end }, timeZone);
    return { startMs, endMs };
  }
  // Unreachable with start !== end: yesterday's night always started before now.
  return null;
}
