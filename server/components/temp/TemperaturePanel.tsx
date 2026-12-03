"use client";
// Panel 05: the hottest PC of each room as an LED arc gauge with the alert threshold, then the five hottest
// PCs of the school. Selectors return strings, so the gauges move only when a temperature changes.
import { pcLabel, SCHOOL, type Snapshot } from "@/lib/contract";
import { formatTemp } from "@/lib/client/format";
import { pcFullName, roomStats } from "@/lib/client/derive";
import { useSnapshot } from "@/lib/client/hooks/useLive";
import { Led, Panel, Waiting } from "@/components/ui/Panel";
import { ArcGauge, GAUGE_MAX_C, GAUGE_MIN_C } from "@/components/temp/ArcGauge";

const HOTTEST_COUNT = 5;
/** A gauge is ~90 px wide: "Administration" is shortened on the drawing (the spoken label keeps it whole). */
const SHORT_ROOM: Record<string, string> = { administration: "Admin." };

/** "temp;pc" per room, then the threshold: "62;PC 3|…|70". */
const selectRooms = (s: Snapshot | null): string | null =>
  s ? [...roomStats(s).map((r) => `${r.maxTempC ?? ""};${r.hottestPcId ? pcLabel(r.hottestPcId) : ""}`), String(s.settings.tempAlertC)].join("|") : null;

/** "pcId;temp" of the hottest PCs that are on, hottest first. */
const selectHottest = (s: Snapshot | null): string | null =>
  s
    ? s.pcs
        .filter((pc) => pc.isOn && pc.tempC !== null)
        .sort((a, b) => (b.tempC ?? 0) - (a.tempC ?? 0))
        .slice(0, HOTTEST_COUNT)
        .map((pc) => `${pc.pcId};${pc.tempC}`)
        .join("|")
    : null;

function Gauges({ raw }: { readonly raw: string }) {
  const parts = raw.split("|");
  const threshold = Number(parts.at(-1));
  return (
    <div className="grid grid-cols-5 gap-x-1.5">
      {SCHOOL.map((room, i) => {
        const [temp, pc] = parts[i].split(";");
        return <ArcGauge key={room.id} label={room.name} shortLabel={SHORT_ROOM[room.id] ?? room.name} tempC={temp === "" ? null : Number(temp)} thresholdC={threshold} detail={pc || "éteinte"} />;
      })}
    </div>
  );
}

function HottestList({ raw, threshold }: { readonly raw: string; readonly threshold: number }) {
  const rows = raw ? raw.split("|").map((line) => line.split(";")) : [];
  if (rows.length === 0) return <p className="text-data text-ink-3">Aucun PC allumé.</p>;
  return (
    <ol className="flex flex-col">
      {rows.map(([pcId, temp], i) => {
        const value = Number(temp);
        const isOver = value >= threshold;
        const width = Math.min(1, Math.max(0.04, (value - GAUGE_MIN_C) / (GAUGE_MAX_C - GAUGE_MIN_C)));
        return (
          <li key={pcId} className="grid grid-cols-[1.25rem_minmax(0,1fr)_minmax(0,1.1fr)_3.5rem] items-center gap-3 border-t border-rule py-2 first:border-t-0">
            <span className="font-mono text-[0.75rem] text-ink-3">{i + 1}</span>
            <span className="flex min-w-0 items-center gap-2 text-[0.8125rem] text-ink">
              {isOver ? <Led tone="ink" isBlinking size={6} /> : null}
              <span className="truncate">{pcFullName(pcId)}</span>
            </span>
            <span className="h-2 overflow-hidden" aria-hidden="true">
              <span className="dot-row block h-full text-oled transition-[width] duration-700 ease-glide" style={{ width: `${width * 100}%` }} />
            </span>
            <span className="text-right font-mono text-[0.8125rem] text-ink tabular">{formatTemp(value)}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function TemperaturePanel() {
  const rooms = useSnapshot(selectRooms);
  const hottest = useSnapshot(selectHottest);
  const threshold = rooms ? Number(rooms.split("|").at(-1)) : null;
  return (
    <Panel
      className="h-full"
      id="temperatures"
      index="05"
      title="Températures"
      note={threshold === null ? "Le PC le plus chaud de chaque salle." : `Le PC le plus chaud de chaque salle. Le trait marque le seuil d'alerte (${formatTemp(threshold)}).`}
    >
      {rooms && threshold !== null ? (
        <div className="flex flex-col gap-5">
          <Gauges raw={rooms} />
          <div>
            <h3 className="label-mono mb-1">Les plus chauds</h3>
            <HottestList raw={hottest ?? ""} threshold={threshold} />
          </div>
        </div>
      ) : (
        <Waiting />
      )}
    </Panel>
  );
}
