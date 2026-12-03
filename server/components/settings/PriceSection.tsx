"use client";
// The electricity price: a new price is typed as text ("0,25", "0.2516"), read into integer micro-euros by
// string arithmetic, previewed, and appended to the history from now on. The history itself is read-only:
// past costs keep the price of their time.
import type { Settings } from "@/lib/contract";
import { formatNumber, formatPricePerKwh, NBSP, NNBSP } from "@/lib/client/format";
import { parsePriceToMicroEuros } from "@/lib/client/price";
import { formatDateTime } from "@/lib/client/time";
import { Led } from "@/components/ui/Panel";
import { describedBy, Field, FieldGroup, INPUT } from "@/components/settings/Field";

export interface PriceSectionProps {
  readonly settings: Settings;
  readonly value: string;
  readonly error?: string;
  readonly onChange: (value: string) => void;
  readonly isDisabled: boolean;
}

function Preview({ value, current }: { readonly value: string; readonly current: number }) {
  if (value.trim() === "") return <>{`Laissez vide pour garder le prix actuel (${formatPricePerKwh(current)}${NBSP}€/kWh).`}</>;
  const parsed = parsePriceToMicroEuros(value);
  if (!parsed.isValid) return <>{"Exemples : 0,25 ou 0,2516."}</>;
  if (parsed.microEurosPerKwh === current) return <>{"C'est déjà le prix en vigueur."}</>;
  return (
    <>
      {`Sera ajouté à partir de maintenant${NNBSP}: `}
      <span className="font-mono text-oled">{`${formatPricePerKwh(parsed.microEurosPerKwh)}${NBSP}€/kWh`}</span>
      {` (${formatNumber(parsed.microEurosPerKwh)}${NBSP}µ€).`}
    </>
  );
}

/** The first tariff is in force "from the beginning" (the backend dates it at the Unix epoch): say so. */
function sinceLabel(effectiveFrom: string, timezone: string): string {
  const at = Date.parse(effectiveFrom);
  return at <= 0 ? "Prix initial" : `depuis le ${formatDateTime(at, timezone)}`;
}

function TariffHistory({ settings }: { readonly settings: Settings }) {
  const tariffs = [...settings.tariffs].reverse();
  return (
    <div>
      <p className="label-mono mb-2">Historique des prix</p>
      <ol className="max-h-44 overflow-y-auto rounded-card border border-rule">
        {tariffs.map((tariff, i) => (
          <li key={`${tariff.effectiveFrom}-${tariff.microEurosPerKwh}`} className="flex items-center justify-between gap-3 border-t border-rule px-3 py-2 first:border-t-0">
            <span className="flex items-center gap-2 text-[0.8125rem] text-ink-2">
              {i === 0 ? <Led tone="on" size={6} /> : <Led tone="off" size={6} />}
              {sinceLabel(tariff.effectiveFrom, settings.timezone)}
            </span>
            <span className={`font-mono text-[0.8125rem] tabular ${i === 0 ? "text-ink" : "text-ink-3"}`}>
              {`${formatPricePerKwh(tariff.microEurosPerKwh)}${NBSP}€/kWh`}
              {i === 0 ? <span className="ml-2 text-[0.6875rem] uppercase tracking-[0.12em] text-ink-3">en vigueur</span> : null}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function PriceSection({ settings, value, error, onChange, isDisabled }: PriceSectionProps) {
  const current = settings.tariffs.at(-1)?.microEurosPerKwh ?? 0;
  return (
    <FieldGroup title="Prix de l'électricité" note={`Un nouveau prix s'ajoute à l'historique${NNBSP}; les coûts déjà comptés gardent le prix de leur époque.`}>
      <Field id="prix" label="Nouveau prix" unit="€/kWh" error={error} help={<Preview value={value} current={current} />}>
        <input
          id="prix"
          className={`${INPUT} pr-16`}
          inputMode="decimal"
          autoComplete="off"
          placeholder={formatPricePerKwh(current)}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy("prix", Boolean(error))}
          disabled={isDisabled}
        />
      </Field>
      <TariffHistory settings={settings} />
    </FieldGroup>
  );
}
