"use client";
// Panel 03: the school's power over the last 24 h, refreshed every minute from /api/history, with the live
// value as its pulsing head. The scale (kW, left), the PCs-on scale (right) and the school-time hours sit
// in gutters shared with the CPU heatmap below, so both read on the same hours.
import { useCallback, useMemo, useState } from "react";
import type { Settings, Snapshot } from "@/lib/contract";
import type { PowerModel } from "@/lib/client/chart/power";
import { GUTTER_LEFT, GUTTER_RIGHT, hourTicks } from "@/lib/client/chart/axis";
import { formatKw, NBSP, NNBSP, withUnit } from "@/lib/client/format";
import { formatHm } from "@/lib/client/time";
import { PC_TOTAL } from "@/lib/client/derive";
import { useHistory, useSnapshot } from "@/lib/client/hooks/useLive";
import { Led, Panel, Waiting } from "@/components/ui/Panel";
import { PLOT_HEIGHT, PowerPlot } from "@/components/charts/PowerPlot";

type TimeSettings = Pick<Settings, "timezone" | "nightStartHour" | "nightEndHour">;

const selectWatts = (s: Snapshot | null): number | null => s?.totals.watts ?? null;
/** As one string so the chart's settings object only changes when one of the three values does. */
export const selectTimeKey = (s: Snapshot | null): string | null =>
  s ? `${s.settings.timezone}|${s.settings.nightStartHour}|${s.settings.nightEndHour}` : null;

export function useTimeSettings(): TimeSettings | null {
  const key = useSnapshot(selectTimeKey);
  return useMemo(() => {
    if (!key) return null;
    const [timezone, start, end] = key.split("|");
    return { timezone, nightStartHour: Number(start), nightEndHour: Number(end) };
  }, [key]);
}

function summaryOf(model: PowerModel, timezone: string): string {
  const measured = model.columns.filter((c) => c.watts !== null);
  if (measured.length === 0) return "Pas encore de mesure sur les dernières 24 heures.";
  const peak = measured.reduce((a, b) => ((b.watts ?? 0) > (a.watts ?? 0) ? b : a));
  const low = measured.reduce((a, b) => ((b.watts ?? 0) < (a.watts ?? 0) ? b : a));
  const now = model.columns.at(-1)?.watts ?? null;
  const kw = (w: number | null): string => withUnit(formatKw(w ?? 0), "kW");
  return `Sur 24${NBSP}heures${NNBSP}: pic de ${kw(peak.watts)} à ${formatHm(peak.at, timezone)}, minimum de ${kw(low.watts)} à ${formatHm(low.at, timezone)}${now === null ? "" : `${NNBSP}; en ce moment ${kw(now)}`}.`;
}

function YAxis({ model }: { readonly model: PowerModel | null }) {
  const steps = [1, 0.75, 0.5, 0.25, 0];
  return (
    <div className="relative shrink-0" style={{ width: GUTTER_LEFT, height: PLOT_HEIGHT }} aria-hidden="true">
      {model ? steps.map((f) => (
        <span key={f} className="absolute right-3 -translate-y-1/2 font-mono text-[0.6875rem] text-ink-3 tabular" style={{ top: `${(1 - f) * 100}%` }}>
          {f === 1 ? withUnit(formatKw(model.maxWatts * f), "kW") : formatKw(model.maxWatts * f)}
        </span>
      )) : null}
    </div>
  );
}

function PcsAxis() {
  return (
    <div className="relative shrink-0" style={{ width: GUTTER_RIGHT, height: PLOT_HEIGHT }} aria-hidden="true">
      {[PC_TOTAL, PC_TOTAL / 2, 0].map((n) => (
        <span key={n} className="absolute left-2.5 -translate-y-1/2 font-mono text-[0.6875rem] text-ink-3 tabular" style={{ top: `${(1 - n / PC_TOTAL) * 100}%` }}>
          {n === PC_TOTAL ? `${n}${NBSP}PC` : n}
        </span>
      ))}
    </div>
  );
}

export function HourAxis({ start, end, timezone }: { readonly start: number; readonly end: number; readonly timezone: string }) {
  const ticks = hourTicks(start, end, timezone);
  return (
    <div className="relative mt-2 h-4" style={{ marginLeft: GUTTER_LEFT, marginRight: GUTTER_RIGHT }} aria-hidden="true">
      {ticks.map((t) => (
        <span key={t.x} className="absolute -translate-x-1/2 font-mono text-[0.6875rem] text-ink-3" style={{ left: `${t.x * 100}%` }}>
          {t.label}
        </span>
      ))}
    </div>
  );
}

function Legend({ isStale }: { readonly isStale: boolean }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.75rem] text-ink-2">
      <li className="flex items-center gap-1.5"><Led tone="on" size={7} />Puissance</li>
      <li className="flex items-center gap-1.5"><span className="h-px w-4 bg-ink-2" />PC allumés</li>
      <li className="flex items-center gap-1.5"><span className="h-[7px] w-[7px] rounded-full bg-dot-dim" />Nuit</li>
      {isStale ? <li className="flex items-center gap-1.5"><Led tone="ink" isBlinking size={7} />Mise à jour en échec</li> : null}
    </ul>
  );
}

export function PowerChart() {
  const history = useHistory();
  const liveWatts = useSnapshot(selectWatts);
  const settings = useTimeSettings();
  const [model, setModel] = useState<PowerModel | null>(null);
  const onModel = useCallback((next: PowerModel) => setModel(next), []);
  const data = history.status === "loading" ? null : history.history;
  const summary = model && settings ? summaryOf(model, settings.timezone) : "Chargement de l'historique.";
  return (
    <Panel className="h-full" id="puissance" index="03" title="Puissance sur 24 heures" note={`Une colonne de LED par tranche de temps${NNBSP}; la tête qui pulse, c'est maintenant.`} aside={<Legend isStale={history.status === "error"} />}>
      <figure className="m-0 flex flex-1 flex-col">
        <div className="flex">
          <YAxis model={model} />
          <div className="min-w-0 flex-1">
            {data && settings ? <PowerPlot history={data} liveWatts={liveWatts} settings={settings} onModel={onModel} /> : <div style={{ height: PLOT_HEIGHT }} className="grid place-items-center"><Waiting label="Chargement de l'historique…" /></div>}
          </div>
          <PcsAxis />
        </div>
        {model && settings ? <HourAxis start={model.start} end={model.end} timezone={settings.timezone} /> : <div className="mt-2 h-4" />}
        <figcaption className="mt-auto pt-3 text-[0.8125rem] text-ink-3">{summary}</figcaption>
      </figure>
    </Panel>
  );
}
