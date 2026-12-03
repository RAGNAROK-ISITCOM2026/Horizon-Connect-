// The settings form as data: what the inputs hold (strings, as typed), and the SettingsUpdate they turn
// into. Only changed fields are sent; a new price is appended as a tariff by the backend, never an edit.
// The checks here are a courtesy to the person typing; the backend stays the judge (its 400 is shown as is).
import type { Settings, SettingsUpdate } from "@/lib/contract";
import { parsePriceToMicroEuros } from "@/lib/client/price";
import { isKnownTimezone } from "@/lib/client/time";

export interface SettingsFormState {
  /** Empty = keep the current price. */
  readonly price: string;
  readonly timezone: string;
  readonly nightStartHour: string;
  readonly nightEndHour: string;
  readonly tempAlertC: string;
  readonly cpuAlertPercent: string;
  readonly idleWatts: string;
  readonly fullLoadExtraWatts: string;
}

export type FormField = keyof SettingsFormState;
export type FormErrors = Partial<Record<FormField, string>>;

type IntegerField = Exclude<FormField, "price" | "timezone">;

/** Bounds a person could mean; outside them it is a typing slip. */
export const INTEGER_RULES: Record<IntegerField, { readonly min: number; readonly max: number; readonly name: string }> = {
  nightStartHour: { min: 0, max: 23, name: "L'heure de début de nuit" },
  nightEndHour: { min: 0, max: 23, name: "L'heure de fin de nuit" },
  tempAlertC: { min: 30, max: 110, name: "Le seuil de température" },
  cpuAlertPercent: { min: 1, max: 100, name: "Le seuil de processeur" },
  idleWatts: { min: 1, max: 1000, name: "La puissance au repos" },
  fullLoadExtraWatts: { min: 0, max: 2000, name: "La puissance en plus à pleine charge" },
};

export function formFromSettings(settings: Settings): SettingsFormState {
  return {
    price: "",
    timezone: settings.timezone,
    nightStartHour: String(settings.nightStartHour),
    nightEndHour: String(settings.nightEndHour),
    tempAlertC: String(settings.tempAlertC),
    cpuAlertPercent: String(settings.cpuAlertPercent),
    idleWatts: String(settings.idleWatts),
    fullLoadExtraWatts: String(settings.fullLoadExtraWatts),
  };
}

function readInteger(field: IntegerField, raw: string): { value: number } | { error: string } {
  const rule = INTEGER_RULES[field];
  const text = raw.trim();
  if (!/^\d+$/.test(text)) return { error: `${rule.name} doit être un nombre entier.` };
  const value = Number.parseInt(text, 10);
  if (value < rule.min || value > rule.max) return { error: `${rule.name} doit être entre ${rule.min} et ${rule.max}.` };
  return { value };
}

export interface FormResult {
  readonly update: SettingsUpdate;
  readonly errors: FormErrors;
}

/** Validates the form against the current settings; `update` holds only what changed. */
export function formToUpdate(form: SettingsFormState, current: Settings): FormResult {
  const errors: FormErrors = {};
  const update: Record<string, number | string> = {};
  for (const field of Object.keys(INTEGER_RULES) as IntegerField[]) {
    const read = readInteger(field, form[field]);
    if ("error" in read) errors[field] = read.error;
    else if (read.value !== current[field]) update[field] = read.value;
  }
  // Same rule as the backend (an empty night is refused there too): said beside the field, before the PUT.
  if (!errors.nightStartHour && !errors.nightEndHour && form.nightStartHour.trim() === form.nightEndHour.trim()) {
    errors.nightEndHour = "La nuit doit commencer et finir à des heures différentes.";
    delete update.nightStartHour;
    delete update.nightEndHour;
  }
  const timezone = form.timezone.trim();
  if (!isKnownTimezone(timezone) || timezone === "") errors.timezone = "Fuseau horaire inconnu (exemple : Africa/Tunis).";
  else if (timezone !== current.timezone) update.timezone = timezone;
  if (form.price.trim() !== "") {
    const price = parsePriceToMicroEuros(form.price);
    const inForce = current.tariffs.at(-1)?.microEurosPerKwh;
    if (!price.isValid) errors.price = price.error;
    else if (price.microEurosPerKwh !== inForce) update.newPriceMicroEurosPerKwh = price.microEurosPerKwh;
  }
  return { update: update as SettingsUpdate, errors };
}

export const hasChanges = (update: SettingsUpdate): boolean => Object.keys(update).length > 0;
