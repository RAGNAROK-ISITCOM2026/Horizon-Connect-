"use client";
// The card shown when a PC on the map is hovered or focused: its live values, in plain French.
import { useMemo } from "react";
import { pcLabel, type PcState, type Snapshot } from "@/lib/contract";
import { costMicroEuros, formatEuros, formatIdle, formatPercent, formatTemp, formatWh, NBSP, withUnit } from "@/lib/client/format";
import { priceAt, roomNameOf } from "@/lib/client/derive";
import { useSnapshot } from "@/lib/client/hooks/useLive";
import { Led } from "@/components/ui/Panel";

export interface PcView {
  readonly pc: PcState | null;
  readonly priceMicroEurosPerKwh: number;
  readonly alerts: readonly string[];
}

/** A stable selector per PC id (useStoreSelect keys its cache on the selector). */
export function usePcView(pcId: string): PcView | null {
  const select = useMemo(
    () => (s: Snapshot | null): PcView | null => {
      if (!s) return null;
      return {
        pc: s.pcs.find((pc) => pc.pcId === pcId) ?? null,
        priceMicroEurosPerKwh: priceAt(s.settings, Date.parse(s.at)),
        alerts: s.alerts.filter((a) => a.pcId === pcId).map((a) => a.message),
      };
    },
    [pcId],
  );
  return useSnapshot(select);
}

export function pcStateText(pc: PcState | null): string {
  if (!pc || pc.lastSeen === null) return "Jamais vu";
  if (pc.isStale) return "Silencieux (dernières valeurs)";
  return pc.isOn ? "Allumé" : "Éteint";
}

export function PcFacts({ view }: { readonly view: PcView }) {
  const { pc } = view;
  const rows: readonly (readonly [string, string, boolean])[] = [
    ["Processeur", formatPercent(pc?.isOn ? pc.cpuPercent : null), Boolean(pc?.isOn)],
    ["Température", formatTemp(pc?.isOn ? pc.tempC : null), false],
    ["Puissance", pc?.isOn ? `≈${NBSP}${withUnit(formatWh(pc.watts), "W")}` : "—", Boolean(pc?.isOn)],
    ["Inactif depuis", pc?.isOn ? formatIdle(pc.idleSeconds) : "—", false],
    ["Énergie aujourd'hui", pc ? withUnit(formatWh(pc.energyTodayWh), "Wh") : "—", false],
    ["Coût aujourd'hui", pc ? withUnit(formatEuros(costMicroEuros(pc.energyTodayWh, view.priceMicroEurosPerKwh)), "€") : "—", false],
  ];
  return (
    <dl className="divide-y divide-rule">
      {rows.map(([label, value, isLive]) => (
        <div key={label} className="flex items-baseline justify-between gap-4 py-1">
          <dt className="label-mono">{label}</dt>
          <dd className={`font-mono text-[0.8125rem] tabular ${isLive ? "text-oled" : "text-ink"}`}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function PcTooltip({ pcId }: { readonly pcId: string }) {
  const view = usePcView(pcId);
  if (!view) return null;
  const isOn = Boolean(view.pc?.isOn);
  return (
    <div className="w-64 rounded-card border border-rule-strong bg-night-1/95 p-4 shadow-[0_18px_40px_rgb(0_0_0/0.6)] backdrop-blur">
      <p className="label-mono">{roomNameOf(pcId)}</p>
      <p className="mt-1 flex items-center gap-2 text-ink">
        <Led tone={isOn ? (view.pc?.isStale ? "mid" : "on") : "off"} size={8} />
        <span className="font-medium">{pcLabel(pcId)}</span>
        <span className="text-[0.8125rem] text-ink-2">{pcStateText(view.pc)}</span>
      </p>
      <div className="mt-3">
        <PcFacts view={view} />
      </div>
      {view.alerts.length > 0 ? (
        <ul className="mt-3 flex flex-col gap-1 border-t border-rule pt-3 text-[0.8125rem] text-ink">
          {view.alerts.map((message) => (
            <li key={message} className="flex items-start gap-2">
              <Led tone="ink" isBlinking size={6} className="mt-1.5" />
              {message}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
