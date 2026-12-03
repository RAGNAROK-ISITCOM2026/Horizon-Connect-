// Settings rules, pure: defaults, edge validation of PUT /api/settings bodies and of the stored file,
// and how an update is applied. Errors are French: the dashboard shows them as they are.

import type { Settings, SettingsUpdate, Tariff } from "@/lib/contract";
import { MAX_PRICE_MICRO_EUROS_PER_KWH } from "@/lib/server/env";
import { MINUTE_MS, isValidTimeZone } from "@/lib/server/time";

/** First-run values of the settings not given by the environment; all editable in the dashboard.
 *  Watts: the website's "≈60 W idle" estimate. Night: after the last staff leave, before the first arrive. */
export const DEFAULT_SETTINGS_WITHOUT_ENV = {
  nightStartHour: 20,
  nightEndHour: 6,
  tempAlertC: 80,
  cpuAlertPercent: 90,
  idleWatts: 60,
  fullLoadExtraWatts: 60,
} as const;

/** The first tariff applies from the epoch: readings older than the first saved price (e.g. the fake
 *  agents' --history) are priced with it rather than left without a price. */
const FIRST_TARIFF_FROM = new Date(0).toISOString();

export function defaultSettings(timezone: string, initialPriceMicroEurosPerKwh: number): Settings {
  return {
    tariffs: [{ effectiveFrom: FIRST_TARIFF_FROM, microEurosPerKwh: initialPriceMicroEurosPerKwh }],
    timezone,
    ...DEFAULT_SETTINGS_WITHOUT_ENV,
  };
}

interface IntegerRule {
  readonly min: number;
  readonly max: number;
  readonly label: string;
}

const INTEGER_RULES = {
  nightStartHour: { min: 0, max: 23, label: "L'heure de début de nuit" },
  nightEndHour: { min: 0, max: 23, label: "L'heure de fin de nuit" },
  tempAlertC: { min: 40, max: 110, label: "Le seuil de température (°C)" },
  cpuAlertPercent: { min: 1, max: 100, label: "Le seuil processeur (%)" },
  idleWatts: { min: 0, max: 1000, label: "La consommation au repos (W)" },
  fullLoadExtraWatts: { min: 0, max: 1000, label: "Le supplément à pleine charge (W)" },
  newPriceMicroEurosPerKwh: { min: 0, max: MAX_PRICE_MICRO_EUROS_PER_KWH, label: "Le prix (µ€/kWh)" },
} as const satisfies Record<string, IntegerRule>;

type IntegerField = keyof typeof INTEGER_RULES;
const UPDATE_KEYS: ReadonlySet<string> = new Set(["timezone", ...Object.keys(INTEGER_RULES)]);

export type Validated<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: string };

function integerError(field: IntegerField, value: unknown): string | null {
  const rule: IntegerRule = INTEGER_RULES[field];
  if (typeof value === "number" && Number.isInteger(value) && value >= rule.min && value <= rule.max) return null;
  return `${rule.label} doit être un nombre entier de ${rule.min} à ${rule.max}.`;
}

function timezoneError(value: unknown): string | null {
  if (typeof value === "string" && value.length <= 64 && isValidTimeZone(value)) return null;
  return "Le fuseau horaire doit être un nom IANA valide, par exemple « Africa/Tunis ».";
}

function nightError(start: number, end: number): string | null {
  return start === end ? "La nuit doit commencer et finir à des heures différentes." : null;
}

/** Edge validation of a PUT body. `current` is needed to check the night hours once merged. */
export function validateSettingsUpdate(body: unknown, current: Settings): Validated<SettingsUpdate> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, error: "Le corps de la requête doit être un objet JSON." };
  }
  const o = body as Record<string, unknown>;
  const unknownKey = Object.keys(o).find((key) => !UPDATE_KEYS.has(key));
  if (unknownKey) return { ok: false, error: `Réglage inconnu : « ${unknownKey} ».` };
  if (o.timezone !== undefined) {
    const error = timezoneError(o.timezone);
    if (error) return { ok: false, error };
  }
  for (const field of Object.keys(INTEGER_RULES) as IntegerField[]) {
    const error = o[field] === undefined ? null : integerError(field, o[field]);
    if (error) return { ok: false, error };
  }
  const update = o as SettingsUpdate;
  const error = nightError(update.nightStartHour ?? current.nightStartHour, update.nightEndHour ?? current.nightEndHour);
  return error ? { ok: false, error } : { ok: true, value: update };
}

/**
 * A new price takes effect at the start of the next minute (now, if now is a whole minute). Energy is
 * kept in minute buckets, so a price that starts on a bucket boundary makes every cost exact.
 * Append-only: earlier tariffs are never edited (CLAUDE.md §6.3).
 */
export function applySettingsUpdate(current: Settings, update: SettingsUpdate, nowMs: number): Settings {
  const { newPriceMicroEurosPerKwh, ...fields } = update;
  const tariffs: Tariff[] = [...current.tariffs];
  if (newPriceMicroEurosPerKwh !== undefined) {
    const effectiveFrom = new Date(Math.ceil(nowMs / MINUTE_MS) * MINUTE_MS).toISOString();
    tariffs.push({ effectiveFrom, microEurosPerKwh: newPriceMicroEurosPerKwh });
  }
  return { ...current, ...fields, tariffs };
}

function tariffsError(value: unknown): string | null {
  if (!Array.isArray(value) || value.length === 0) return "tariffs must be a non-empty array";
  let previousMs = -Infinity;
  for (const tariff of value as unknown[]) {
    const t = tariff as Partial<Record<keyof Tariff, unknown>> | null;
    const fromMs = typeof t?.effectiveFrom === "string" ? Date.parse(t.effectiveFrom) : NaN;
    if (Number.isNaN(fromMs) || fromMs < previousMs) return "tariffs must have valid, ordered effectiveFrom dates";
    if (integerError("newPriceMicroEurosPerKwh", t?.microEurosPerKwh)) return "a tariff price is out of range";
    previousMs = fromMs;
  }
  return null;
}

/** Validates settings.json as read from disk. Errors are for the server log (English). */
export function parseStoredSettings(raw: unknown): Validated<Settings> {
  if (typeof raw !== "object" || raw === null) return { ok: false, error: "not a JSON object" };
  const o = raw as Record<string, unknown>;
  const problem =
    tariffsError(o.tariffs) ??
    (timezoneError(o.timezone) ? "timezone is invalid" : null) ??
    (Object.keys(DEFAULT_SETTINGS_WITHOUT_ENV) as IntegerField[]).map((f) => (integerError(f, o[f]) ? `${f} is invalid` : null)).find(Boolean) ??
    (o.nightStartHour === o.nightEndHour ? "night start and end are equal" : null);
  if (problem) return { ok: false, error: problem };
  const s = o as unknown as Settings;
  return {
    ok: true,
    value: {
      tariffs: s.tariffs.map((t) => ({ effectiveFrom: t.effectiveFrom, microEurosPerKwh: t.microEurosPerKwh })),
      timezone: s.timezone,
      nightStartHour: s.nightStartHour,
      nightEndHour: s.nightEndHour,
      tempAlertC: s.tempAlertC,
      cpuAlertPercent: s.cpuAlertPercent,
      idleWatts: s.idleWatts,
      fullLoadExtraWatts: s.fullLoadExtraWatts,
    },
  };
}
