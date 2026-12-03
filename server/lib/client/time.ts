// School-time helpers: every clock, axis and "night" on the dashboard is read in the school's timezone
// (Settings.timezone), not the browser's, so an admin abroad sees the school's day. Pure: no React.
import type { Settings } from "@/lib/contract";

const cache = new Map<string, Intl.DateTimeFormat>();

/**
 * One formatter per (timezone, shape). An unknown timezone fails OPEN to UTC: the backend validates the
 * setting, so this only guards a stale value, and a clock in UTC is better than a blank dashboard.
 */
function formatter(timeZone: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${timeZone}|${JSON.stringify(options)}`;
  let found = cache.get(key);
  if (!found) {
    try {
      found = new Intl.DateTimeFormat("fr-FR", { ...options, timeZone });
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      found = new Intl.DateTimeFormat("fr-FR", { ...options, timeZone: "UTC" });
    }
    cache.set(key, found);
  }
  return found;
}

const HM: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit", hourCycle: "h23" };
const HOUR: Intl.DateTimeFormatOptions = { hour: "numeric", hourCycle: "h23" };
const DAY: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" };
const FULL: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" };

/** "14:05" in the school's timezone. */
export const formatHm = (at: Date | number, timeZone: string): string => formatter(timeZone, HM).format(at);

/** "mer. 3 déc." in the school's timezone. */
export const formatDay = (at: Date | number, timeZone: string): string => formatter(timeZone, DAY).format(at);

/** "3 déc. 2026, 14:05": tariff history dates. */
export const formatDateTime = (at: Date | number, timeZone: string): string => formatter(timeZone, FULL).format(at);

/** Hour of the day 0-23 in the school's timezone. */
export function hourIn(at: Date | number, timeZone: string): number {
  const hour = Number.parseInt(formatter(timeZone, HOUR).format(at), 10);
  return Number.isFinite(hour) ? hour % 24 : 0;
}

/** Night = from nightStartHour (inclusive) to nightEndHour (exclusive), wrapping past midnight. */
export function isNightHour(hour: number, settings: Pick<Settings, "nightStartHour" | "nightEndHour">): boolean {
  const { nightStartHour: start, nightEndHour: end } = settings;
  if (start === end) return false;
  return start < end ? hour >= start && hour < end : hour >= start || hour < end;
}

/** "22 h" for an axis or a setting. */
export const hourLabel = (hour: number): string => `${hour} h`;

/** Timezones offered in the settings; any other IANA name can still be typed. */
export const COMMON_TIMEZONES: readonly { readonly id: string; readonly label: string }[] = [
  { id: "Africa/Tunis", label: "Tunis" },
  { id: "Europe/Paris", label: "Paris" },
  { id: "Africa/Algiers", label: "Alger" },
  { id: "Africa/Casablanca", label: "Casablanca" },
  { id: "Europe/Brussels", label: "Bruxelles" },
  { id: "Europe/Zurich", label: "Zurich" },
  { id: "Europe/London", label: "Londres" },
  { id: "America/Montreal", label: "Montréal" },
  { id: "Indian/Reunion", label: "La Réunion" },
  { id: "America/Martinique", label: "Martinique" },
  { id: "Pacific/Noumea", label: "Nouméa" },
  { id: "UTC", label: "UTC" },
];

/** Whether the browser knows this IANA name (checked before sending it, so the 400 is the backend's last word). */
export function isKnownTimezone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("fr-FR", { timeZone });
    return true;
  } catch (error) {
    if (error instanceof RangeError) return false;
    throw error;
  }
}
