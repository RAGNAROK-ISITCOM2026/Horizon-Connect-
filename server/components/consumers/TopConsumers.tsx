"use client";
// Panel 06: the PCs that used the most energy today, as rows of LED dots scaled to the biggest, with Wh
// and €. A PC's cost uses the tariff in force now (an estimate per PC); the school's total cost in the
// figures above comes from the backend, which prices each hour at the tariff of its time.
import type { Snapshot } from "@/lib/contract";
import { costMicroEuros, formatEuros, formatWh, NBSP, withUnit } from "@/lib/client/format";
import { pcFullName, priceAt } from "@/lib/client/derive";
import { useSnapshot } from "@/lib/client/hooks/useLive";
import { Panel, Waiting } from "@/components/ui/Panel";

const COUNT = 6;

/** "pcId;Wh;µ€;isOn" for the top PCs, biggest first. */
const selectTop = (s: Snapshot | null): string | null => {
  if (!s) return null;
  const price = priceAt(s.settings, Date.parse(s.at));
  return [...s.pcs]
    .sort((a, b) => b.energyTodayWh - a.energyTodayWh)
    .slice(0, COUNT)
    .map((pc) => `${pc.pcId};${pc.energyTodayWh};${costMicroEuros(pc.energyTodayWh, price)};${pc.isOn ? 1 : 0}`)
    .join("|");
};

export function TopConsumers() {
  const raw = useSnapshot(selectTop);
  const rows = raw ? raw.split("|").filter(Boolean).map((line) => line.split(";")) : null;
  const max = rows ? Math.max(1, ...rows.map(([, wh]) => Number(wh))) : 1;
  return (
    <Panel id="consommateurs" index="06" title="Plus gros consommateurs" note="Énergie de chaque PC depuis minuit (heure de l'école), estimée.">
      {rows ? (
        <ol className="grid gap-x-10 md:grid-cols-2 2xl:grid-cols-3" aria-label="PC classés par énergie consommée aujourd'hui">
          {rows.map(([pcId, wh, micro, isOn], i) => (
            <li key={pcId} className="grid grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 py-2.5">
              <span className="font-mono text-[0.75rem] text-ink-3">{i + 1}</span>
              <span className="truncate text-[0.8125rem] text-ink">{pcFullName(pcId)}</span>
              <span className="text-right font-mono text-[0.8125rem] text-ink tabular">
                {withUnit(formatWh(Number(wh)), "Wh")}
                <span className="ml-2 text-ink-3">{`${formatEuros(Number(micro))}${NBSP}€`}</span>
              </span>
              <span className="col-start-2 col-end-4 h-2 overflow-hidden" aria-hidden="true">
                <span
                  className={`dot-row block h-full transition-[width] duration-700 ease-glide ${isOn === "1" ? "text-oled" : "text-ink-3"}`}
                  style={{ width: `${Math.max(2, (Number(wh) / max) * 100)}%` }}
                />
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <Waiting />
      )}
    </Panel>
  );
}
