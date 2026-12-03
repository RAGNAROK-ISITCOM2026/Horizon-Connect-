"use client";
// Row 1: the five figures a manager reads first. Each figure selects its own formatted string from the
// snapshot, so a figure re-renders (and its changed digits light up) only when its text actually changes.
// Cyan only for what is live and ON (power, PCs on); waste and temperature stay ink.
import type { ReactNode } from "react";
import type { Snapshot } from "@/lib/contract";
import { formatEuros, formatKw, formatKwh, formatTemp, NBSP, NNBSP } from "@/lib/client/format";
import { hottestPc, pcFullName, PC_TOTAL } from "@/lib/client/derive";
import { hourLabel } from "@/lib/client/time";
import { useSnapshot } from "@/lib/client/hooks/useLive";
import { Approx, DotText, RollValue } from "@/components/ui/DotFigure";
import { Led } from "@/components/ui/Panel";
import { PcLedStrip } from "@/components/kpi/PcLedStrip";

interface KpiProps {
  readonly label: string;
  readonly children: ReactNode;
  readonly foot: ReactNode;
}

/** dt first in the DOM (valid <dl>, read "label: value"). */
function Kpi({ label, children, foot }: KpiProps) {
  return (
    <div className="flex min-w-0 flex-col gap-3 border-l border-rule px-5 py-4 first:border-l-0 xl:px-6">
      <dt className="label-mono">{label}</dt>
      <dd className="flex min-h-[3.25rem] items-end gap-2">{children}</dd>
      <dd className="min-h-[1.25rem] text-[0.8125rem] leading-snug text-ink-2">{foot}</dd>
    </div>
  );
}

const Unit = ({ children }: { readonly children: ReactNode }) => <span className="pb-1 font-mono text-data text-ink-2">{children}</span>;
const DASH = "—";

const selectWatts = (s: Snapshot | null): number | null => s?.totals.watts ?? null;
const selectEnergy = (s: Snapshot | null): string | null => (s ? formatKwh(s.totals.energyTodayWh) : null);
const selectCost = (s: Snapshot | null): string | null => (s ? formatEuros(s.totals.costTodayMicroEuros) : null);
const selectOn = (s: Snapshot | null): number | null => s?.totals.pcsOn ?? null;
const selectNight = (s: Snapshot | null): string | null =>
  s ? `${formatKwh(s.totals.energyNightWh)}|${formatEuros(s.totals.costNightMicroEuros)}|${s.settings.nightStartHour}|${s.settings.nightEndHour}` : null;
const selectHot = (s: Snapshot | null): string | null => {
  if (!s) return null;
  const pc = hottestPc(s.pcs);
  return pc ? `${pc.tempC}|${pcFullName(pc.pcId)}|${(pc.tempC ?? 0) >= s.settings.tempAlertC ? s.settings.tempAlertC : ""}` : "none";
};

function PowerKpi() {
  const watts = useSnapshot(selectWatts);
  return (
    <Kpi label="Puissance instantanée" foot="Estimée d'après les processeurs">
      <DotText isSquare isLive={(watts ?? 0) > 0} className="flex items-start">
        <Approx />
        <RollValue value={watts === null ? DASH : formatKw(watts)} />
      </DotText>
      <Unit>kW</Unit>
    </Kpi>
  );
}

function EnergyKpi() {
  const energy = useSnapshot(selectEnergy);
  const cost = useSnapshot(selectCost);
  return (
    <Kpi label="Énergie aujourd'hui" foot={cost === null ? DASH : <>Coût{NNBSP}: <span className="font-mono text-ink">{`${cost}${NBSP}€`}</span></>}>
      <DotText isSquare className="flex items-start">
        <Approx />
        <RollValue value={energy ?? DASH} />
      </DotText>
      <Unit>kWh</Unit>
    </Kpi>
  );
}

function PcsOnKpi() {
  const on = useSnapshot(selectOn);
  return (
    <Kpi label="PC allumés" foot={<PcLedStrip />}>
      <DotText isSquare isLive={(on ?? 0) > 0}>
        <RollValue value={on === null ? DASH : String(on)} />
      </DotText>
      <Unit>{`/${NBSP}${PC_TOTAL}`}</Unit>
    </Kpi>
  );
}

function NightKpi() {
  const night = useSnapshot(selectNight);
  const [kwh, euros, start, end] = night ? night.split("|") : [DASH, DASH, "", ""];
  const foot = night ? (
    <span className="flex items-center gap-2">
      <span className="font-mono text-ink">{`${euros}${NBSP}€`}</span>
      {` · de ${hourLabel(Number(start))} à ${hourLabel(Number(end))}`}
    </span>
  ) : DASH;
  return (
    <Kpi label="Gaspillage cette nuit" foot={foot}>
      <DotText isSquare className="flex items-start">
        <Approx />
        <RollValue value={kwh} />
      </DotText>
      <Unit>kWh</Unit>
    </Kpi>
  );
}

function HotKpi() {
  const hot = useSnapshot(selectHot);
  const [temp, name, threshold] = hot && hot !== "none" ? hot.split("|") : [null, null, ""];
  const foot = name ? (
    <span className="flex items-center gap-2">
      {threshold ? <Led tone="ink" isBlinking size={7} /> : null}
      <span>{threshold ? `${name} · seuil ${formatTemp(Number(threshold))} dépassé` : name}</span>
    </span>
  ) : hot === "none" ? "Aucun PC allumé" : DASH;
  return (
    <Kpi label="Température max" foot={foot}>
      <DotText isSquare>
        <RollValue value={temp ?? DASH} />
      </DotText>
      <Unit>°C</Unit>
    </Kpi>
  );
}

export function KpiStrip() {
  return (
    <section aria-label="Chiffres clés" className="relative rounded-panel border border-rule bg-night-1/90">
      <dl className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
        <PowerKpi />
        <EnergyKpi />
        <PcsOnKpi />
        <NightKpi />
        <HotKpi />
      </dl>
    </section>
  );
}
