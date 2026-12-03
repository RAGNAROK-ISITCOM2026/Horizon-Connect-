"use client";
// The other settings: school time and night hours, alert thresholds, and the two wattages that drive the
// power estimate (with a worked example, so the person sees what the numbers do).
import { useState } from "react";
import { formatNumber, NBSP, NNBSP } from "@/lib/client/format";
import { COMMON_TIMEZONES, hourLabel } from "@/lib/client/time";
import type { FormErrors, FormField, SettingsFormState } from "@/lib/client/settingsForm";
import { describedBy, Field, FieldGroup, INPUT } from "@/components/settings/Field";

export interface SectionProps {
  readonly form: SettingsFormState;
  readonly errors: FormErrors;
  readonly set: (field: FormField, value: string) => void;
  readonly isDisabled: boolean;
}

const OTHER = "__autre__";
const HOURS = Array.from({ length: 24 }, (_, h) => h);

interface NumberInputProps extends SectionProps {
  readonly field: FormField;
  readonly id: string;
}

function NumberInput({ field, id, form, errors, set, isDisabled }: NumberInputProps) {
  return (
    <input
      id={id}
      className={`${INPUT} pr-12`}
      inputMode="numeric"
      autoComplete="off"
      value={form[field]}
      onChange={(event) => set(field, event.target.value)}
      aria-invalid={Boolean(errors[field])}
      aria-describedby={describedBy(id, Boolean(errors[field]))}
      disabled={isDisabled}
    />
  );
}

function HourSelect({ field, id, form, errors, set, isDisabled }: NumberInputProps) {
  return (
    <select id={id} className={INPUT} value={form[field]} onChange={(event) => set(field, event.target.value)} disabled={isDisabled} aria-invalid={Boolean(errors[field])} aria-describedby={describedBy(id, Boolean(errors[field]))}>
      {HOURS.map((h) => <option key={h} value={String(h)}>{hourLabel(h)}</option>)}
    </select>
  );
}

export function TimeSection(props: SectionProps) {
  const { form, errors, set, isDisabled } = props;
  const isListed = COMMON_TIMEZONES.some((zone) => zone.id === form.timezone);
  const [isCustom, setIsCustom] = useState(!isListed);
  return (
    <FieldGroup title="Heure de l'école" note={`«${NNBSP}Aujourd'hui${NNBSP}», la nuit et les axes des graphiques se lisent dans ce fuseau.`}>
      <Field id="fuseau" label="Fuseau horaire" error={errors.timezone} help={isCustom ? "Nom IANA, par exemple Africa/Tunis ou Europe/Paris." : `${form.timezone}`}>
        <select
          id="fuseau"
          className={INPUT}
          value={isCustom ? OTHER : form.timezone}
          onChange={(event) => {
            const isOther = event.target.value === OTHER;
            setIsCustom(isOther);
            if (!isOther) set("timezone", event.target.value);
          }}
          aria-describedby={describedBy("fuseau", Boolean(errors.timezone))}
          disabled={isDisabled}
        >
          {COMMON_TIMEZONES.map((zone) => <option key={zone.id} value={zone.id}>{zone.label}</option>)}
          <option value={OTHER}>Autre fuseau…</option>
        </select>
      </Field>
      {isCustom ? (
        <input className={INPUT} aria-label="Autre fuseau horaire (nom IANA)" value={form.timezone} onChange={(event) => set("timezone", event.target.value)} placeholder="Africa/Tunis" disabled={isDisabled} autoComplete="off" />
      ) : null}
      <div className="grid grid-cols-2 gap-4">
        <Field id="nuit-debut" label="Début de la nuit" help="Inclus.">
          <HourSelect {...props} field="nightStartHour" id="nuit-debut" />
        </Field>
        <Field id="nuit-fin" label="Fin de la nuit" help="Exclue." error={errors.nightEndHour}>
          <HourSelect {...props} field="nightEndHour" id="nuit-fin" />
        </Field>
      </div>
      <p className="text-[0.8125rem] text-ink-2">{`Un PC allumé entre ${hourLabel(Number(form.nightStartHour))} et ${hourLabel(Number(form.nightEndHour))} compte comme gaspillage nocturne.`}</p>
    </FieldGroup>
  );
}

export function AlertsSection(props: SectionProps) {
  const { errors } = props;
  return (
    <FieldGroup title="Seuils d'alerte">
      <div className="grid grid-cols-2 gap-4">
        <Field id="seuil-temp" label="Température" unit="°C" error={errors.tempAlertC} help="Alerte dès que ce seuil est atteint.">
          <NumberInput {...props} field="tempAlertC" id="seuil-temp" />
        </Field>
        <Field id="seuil-cpu" label="Processeur" unit="%" error={errors.cpuAlertPercent} help="Alerte quand la charge reste au-dessus.">
          <NumberInput {...props} field="cpuAlertPercent" id="seuil-cpu" />
        </Field>
      </div>
    </FieldGroup>
  );
}

/** "40 W + 37 % × 80 W ≈ 70 W", or nothing while a field is not a number. */
function example(idle: string, extra: string): string | null {
  const idleW = Number.parseInt(idle, 10);
  const extraW = Number.parseInt(extra, 10);
  if (!Number.isFinite(idleW) || !Number.isFinite(extraW)) return null;
  const load = 37;
  return `Exemple${NNBSP}: ${idleW}${NBSP}W + ${load}${NBSP}% × ${extraW}${NBSP}W ≈ ${formatNumber(Math.round(idleW + (load / 100) * extraW))}${NBSP}W pour un PC chargé à ${load}${NBSP}%.`;
}

export function EstimateSection(props: SectionProps) {
  const { form, errors } = props;
  const sample = example(form.idleWatts, form.fullLoadExtraWatts);
  return (
    <FieldGroup title="Estimation de la puissance" note={`Il n'y a pas encore de wattmètre${NNBSP}: la puissance de chaque PC est estimée à partir de sa charge. Ces deux valeurs règlent l'estimation.`}>
      <div className="grid grid-cols-2 gap-4">
        <Field id="watts-repos" label="Au repos" unit="W" error={errors.idleWatts} help="Un PC allumé qui ne fait rien.">
          <NumberInput {...props} field="idleWatts" id="watts-repos" />
        </Field>
        <Field id="watts-charge" label={`En plus à 100${NBSP}%`} unit="W" error={errors.fullLoadExtraWatts} help="Ce qu'il ajoute à pleine charge.">
          <NumberInput {...props} field="fullLoadExtraWatts" id="watts-charge" />
        </Field>
      </div>
      {sample ? <p className="rounded-card border border-rule bg-night-0 px-3 py-2 font-mono text-[0.75rem] text-ink-2">{sample}</p> : null}
    </FieldGroup>
  );
}
