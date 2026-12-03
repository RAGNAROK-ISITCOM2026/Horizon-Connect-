// French number, energy and money formatting for the dashboard. Pure: no React, no DOM.
// Typography follows website/lib/copy.ts (owner: website): no-break space between a number and its unit,
// narrow no-break space before ; : ! ? and inside « ». Numbers are fr-FR ("1 234,5").
// Money arrives as integer micro-euros and stays an integer until the very last step: the euro string is
// built from integer cents, never from a float division (CLAUDE.md §3.6).

/** U+00A0, between a number and its unit ("2,2 kWh", "60 W"). COPY of website/lib/copy.ts NBSP. */
export const NBSP = " ";
/** U+202F, before ; ! ? : and inside « ». COPY of website/lib/copy.ts NNBSP. */
export const NNBSP = " ";

const formatters = new Map<string, Intl.NumberFormat>();

/** Intl formatters are costly to build and this runs every 2 s for every figure: keep one per shape. */
function formatterFor(minFraction: number, maxFraction: number): Intl.NumberFormat {
  const key = `${minFraction}-${maxFraction}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: minFraction, maximumFractionDigits: maxFraction });
    formatters.set(key, formatter);
  }
  return formatter;
}

/** "1 234,5" — fr-FR grouping (narrow no-break space) and decimal comma. */
export function formatNumber(value: number, maxFraction = 0, minFraction = 0): string {
  return formatterFor(minFraction, maxFraction).format(value);
}

/** "3,2 kWh" — value and unit held together by a no-break space. */
export const withUnit = (value: string, unit: string): string => `${value}${NBSP}${unit}`;

/** Watts as kilowatts: "1,24" under 10 kW, "12,4" under 100 kW, then whole kW. */
export function formatKw(watts: number): string {
  const kw = watts / 1000;
  if (kw < 10) return formatNumber(kw, 2, 2);
  return formatNumber(kw, kw < 100 ? 1 : 0, kw < 100 ? 1 : 0);
}

/** Wh as kWh: two decimals under 10 kWh (a school's night waste is a few kWh), else one. */
export function formatKwh(wh: number): string {
  const kwh = wh / 1000;
  return kwh < 10 ? formatNumber(kwh, 2, 2) : formatNumber(kwh, 1, 1);
}

/** "1 234" Wh, for a single PC's energy. */
export const formatWh = (wh: number): string => formatNumber(Math.round(wh));

/**
 * Integer micro-euros → "1 234,56" (no unit). Rounds half up to the cent with integer arithmetic only.
 * Negative amounts never occur in this dashboard; they are clamped to 0 rather than shown wrong.
 */
export function formatEuros(microEuros: number): string {
  const micro = Math.max(0, Math.trunc(microEuros));
  const cents = Math.floor((micro + 5_000) / 10_000);
  const euros = Math.floor(cents / 100);
  const rest = cents % 100;
  return `${formatNumber(euros)},${String(rest).padStart(2, "0")}`;
}

/** A price per kWh, integer micro-euros → "0,25" or "0,2516": at least 2 decimals, at most 6, no trailing 0. */
export function formatPricePerKwh(microEurosPerKwh: number): string {
  const micro = Math.max(0, Math.trunc(microEurosPerKwh));
  const euros = Math.floor(micro / 1_000_000);
  const fraction = String(micro % 1_000_000).padStart(6, "0").replace(/0+$/, "").padEnd(2, "0");
  return `${formatNumber(euros)},${fraction}`;
}

/**
 * Cost of `wh` at a price in µ€/kWh, as integer µ€. Wh × µ€/kWh stays far below 2^53 for a school
 * (1e6 Wh × 1e7 µ€ = 1e13), so the product is exact before the single rounding division.
 */
export const costMicroEuros = (wh: number, microEurosPerKwh: number): number => Math.round((wh * microEurosPerKwh) / 1000);

/** "62 °C" with the no-break space; "—" when unknown. */
export const formatTemp = (tempC: number | null): string => (tempC === null ? "—" : withUnit(formatNumber(tempC), "°C"));

/** "37 %" with the no-break space French puts before %; "—" when unknown. */
export const formatPercent = (value: number | null): string => (value === null ? "—" : withUnit(formatNumber(Math.round(value)), "%"));

/** French agreement: 0 and 1 are singular. COPY of website/lib/copy.ts agree. */
export const agree = (n: number, singular: string, plural: string): string => (n > 1 ? plural : singular);

/** Seconds since the last input as "4 min", "1 h 20"; under a minute the PC is "actif" (someone is on it). */
export function formatIdle(seconds: number | null): string {
  if (seconds === null) return "—";
  if (seconds < 60) return "actif";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return withUnit(String(minutes), "min");
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? withUnit(String(hours), "h") : `${hours}${NBSP}h${NBSP}${String(rest).padStart(2, "0")}`;
}

/** "il y a 3 min" between two ISO instants (now = the snapshot's server time, so clocks never disagree). */
export function formatSince(sinceIso: string, nowIso: string): string {
  const seconds = Math.max(0, (Date.parse(nowIso) - Date.parse(sinceIso)) / 1000);
  if (!Number.isFinite(seconds) || seconds < 60) return "à l'instant";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `il y a ${minutes}${NBSP}min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    const rest = minutes % 60;
    return rest === 0 ? `il y a ${hours}${NBSP}h` : `il y a ${hours}${NBSP}h${NBSP}${String(rest).padStart(2, "0")}`;
  }
  const days = Math.floor(hours / 24);
  return `il y a ${days}${NBSP}j`;
}
