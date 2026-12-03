// Form primitives of the settings drawer: a labelled field with its help and its error, and the input /
// select styles. The error is ink with a marker (never red text: red is for actions only). Server-safe.
import type { ReactNode } from "react";

export const INPUT =
  "h-11 w-full rounded-chip border border-rule-strong bg-night-0 px-3 font-mono text-[0.875rem] text-ink tabular " +
  "placeholder:text-ink-3 transition-colors hover:border-white/30 focus-visible:border-oled-line focus-visible:outline-2 focus-visible:outline-offset-1 " +
  "aria-[invalid=true]:border-ink disabled:opacity-50";

export interface FieldProps {
  readonly id: string;
  readonly label: string;
  readonly help?: ReactNode;
  readonly error?: string;
  /** Unit shown inside the input's right edge ("°C", "W", "€/kWh"). */
  readonly unit?: string;
  readonly children: ReactNode;
}

/** The input inside must carry id={id} and aria-describedby={describedBy(id, …)}. */
export function Field({ id, label, help, error, unit, children }: FieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="label-mono text-ink-2">{label}</label>
      <div className="relative">
        {children}
        {unit ? <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[0.75rem] text-ink-3">{unit}</span> : null}
      </div>
      {error ? (
        <p id={`${id}-erreur`} className="flex items-start gap-2 text-[0.8125rem] text-ink">
          <span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-ink" />
          {error}
        </p>
      ) : null}
      {help ? <p id={`${id}-aide`} className="text-[0.8125rem] leading-snug text-ink-3">{help}</p> : null}
    </div>
  );
}

export const describedBy = (id: string, hasError: boolean, hasHelp = true): string | undefined =>
  [hasError ? `${id}-erreur` : null, hasHelp ? `${id}-aide` : null].filter(Boolean).join(" ") || undefined;

export function FieldGroup({ title, children, note }: { readonly title: string; readonly note?: ReactNode; readonly children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-4 border-t border-rule pt-5">
      <legend className="float-left mb-1 w-full text-[1rem] font-medium text-ink">{title}</legend>
      {note ? <p className="-mt-2 text-[0.8125rem] leading-snug text-ink-3">{note}</p> : null}
      {children}
    </fieldset>
  );
}
