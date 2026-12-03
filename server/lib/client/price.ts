// Parses an electricity price typed by a person ("0,25", "0.2516", "0,25 €") into integer micro-euros per
// kWh by STRING arithmetic: the digits are concatenated, never multiplied as a float, so "0.29" is exactly
// 290 000 µ€ and not 289 999.99… (CLAUDE.md §3.6: no float in a money path).

export type PriceParse =
  | { readonly isValid: true; readonly microEurosPerKwh: number }
  | { readonly isValid: false; readonly error: string };

/** µ€ has 6 decimals: a 7th decimal of a euro cannot be stored, so it is refused rather than rounded. */
const MAX_DECIMALS = 6;
// Up to 99 €/kWh: anything above is a typing slip (a missing comma), not a tariff.
const PRICE_PATTERN = /^(\d{1,2})(?:[.,](\d+))?$/;

export function parsePriceToMicroEuros(input: string): PriceParse {
  const compact = input.replace(/[\s  ]/g, "").replace(/€(\/kWh)?$/i, "");
  if (compact === "") return { isValid: false, error: "Indiquez un prix, par exemple 0,25." };
  const match = PRICE_PATTERN.exec(compact);
  if (!match) return { isValid: false, error: "Prix illisible : écrivez un nombre comme 0,25 ou 0,2516." };
  const [, units, decimals = ""] = match;
  if (decimals.length > MAX_DECIMALS) {
    return { isValid: false, error: `Au plus ${MAX_DECIMALS} décimales (le micro-euro).` };
  }
  const microEurosPerKwh = Number.parseInt(`${units}${decimals.padEnd(MAX_DECIMALS, "0")}`, 10);
  if (microEurosPerKwh === 0) return { isValid: false, error: "Le prix doit être supérieur à 0." };
  return { isValid: true, microEurosPerKwh };
}
