"use client";
// The LED school map: the canvas (MapCanvas) with one real <button> over each monitor, so every PC is
// reachable by keyboard and named for screen readers. Hover or focus shows the PC's card; a click selects it
// for the detail panel. The box has the world's exact aspect, so world → % lands on the drawn monitors.
import { useState } from "react";
import { pcLabel, SCHOOL, type Snapshot } from "@/lib/contract";
import { formatKw, formatPercent, formatTemp, NNBSP, withUnit } from "@/lib/client/format";
import { PC_ORDER, pcsInOrder, roomStats } from "@/lib/client/derive";
import { monitorRect, rectPercent, ROOM_GEOM } from "@/lib/client/school/geometry";
import { selectedPcStore, togglePc } from "@/lib/client/uiState";
import { useStore } from "@/lib/client/store";
import { useSnapshot } from "@/lib/client/hooks/useLive";
import { Panel, Led } from "@/components/ui/Panel";
import { CornerMarks } from "@/components/ui/Technical";
import { MapCanvas } from "@/components/map/MapCanvas";
import { PcTooltip } from "@/components/map/PcTooltip";

const MONITORS = SCHOOL.flatMap((room, ri) => room.pcIds.map((pcId, pi) => ({ pcId, roomIndex: ri, rect: monitorRect(ri, pi) })));

/** Every PC's accessible name in one string per PC, joined: the hotspots re-render only when one changes. */
const selectNames = (s: Snapshot | null): string => {
  if (!s) return PC_ORDER.map((id) => `${pcLabel(id)}, en attente`).join("|");
  const alerted = new Set(s.alerts.map((a) => a.pcId));
  return pcsInOrder(s)
    .map((pc, i) => {
      const name = pcLabel(PC_ORDER[i]);
      if (!pc || !pc.isOn) return `${name}, éteint`;
      const facts = `${name}, allumé, processeur ${formatPercent(pc.cpuPercent)}, ${formatTemp(pc.tempC)}`;
      return alerted.has(pc.pcId) ? `${facts}, alerte` : facts;
    })
    .join("|");
};

const selectRooms = (s: Snapshot | null): string =>
  s ? roomStats(s).map((r) => `${r.on}/${r.total} · ${withUnit(formatKw(r.watts), "kW")}`).join("|") : SCHOOL.map(() => "—").join("|");

const selectSummary = (s: Snapshot | null): string => {
  if (!s) return "Plan de l'école, en attente des données.";
  return `Plan de l'école${NNBSP}: ${s.totals.pcsOn} PC allumés sur ${s.totals.pcsTotal}, ${s.alerts.length} en alerte.`;
};

function RoomLabels() {
  const rooms = useSnapshot(selectRooms).split("|");
  return SCHOOL.map((room, i) => {
    const r = rectPercent(ROOM_GEOM[i]);
    return (
      <span key={room.id} aria-hidden="true" className="pointer-events-none absolute flex gap-2 whitespace-nowrap pl-2 pt-1 font-mono text-[10px] leading-none" style={{ left: `${r.left}%`, top: `${r.top}%` }}>
        <span className="uppercase tracking-[0.14em] text-ink-2">{room.name}</span>
        <span className="tracking-[0.06em] text-ink-3 tabular">{rooms[i]}</span>
      </span>
    );
  });
}

interface HotspotProps {
  readonly index: number;
  readonly name: string;
  readonly isSelected: boolean;
  readonly onHover: (pcId: string | null) => void;
}

function Hotspot({ index, name, isSelected, onHover }: HotspotProps) {
  const { pcId, rect } = MONITORS[index];
  const r = rectPercent(rect, 10);
  return (
    <button
      type="button"
      aria-label={`${SCHOOL[MONITORS[index].roomIndex].name}, ${name}`}
      aria-pressed={isSelected}
      onClick={() => togglePc(pcId)}
      onMouseEnter={() => onHover(pcId)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(pcId)}
      onBlur={() => onHover(null)}
      className="group absolute rounded-chip transition-colors duration-150 ease-relay hover:bg-white/[0.04] focus-visible:outline-offset-1"
      style={{ left: `${r.left}%`, top: `${r.top}%`, width: `${r.width}%`, height: `${r.height}%` }}
    >
      <CornerMarks className={`transition-opacity duration-150 ${isSelected ? "text-ink opacity-100" : "text-ink-2 opacity-0 group-hover:opacity-70"}`} />
    </button>
  );
}

function TooltipLayer({ pcId }: { readonly pcId: string }) {
  const monitor = MONITORS.find((m) => m.pcId === pcId);
  if (!monitor) return null;
  const r = rectPercent(monitor.rect, 10);
  const isUpstairs = monitor.roomIndex < 3;
  // Upstairs cards open below the monitor, downstairs ones above: both stay inside the map.
  const centre = r.left + r.width / 2;
  const style = { left: `${centre}%`, top: `${isUpstairs ? r.top + r.height : r.top}%` };
  // Near the map's sides the card hangs inwards instead of centred, so it is never clipped.
  const align = centre < 22 ? "-translate-x-6" : centre > 78 ? "-translate-x-[calc(100%-1.5rem)]" : "-translate-x-1/2";
  return (
    <div className={`pointer-events-none absolute z-10 ${isUpstairs ? "pt-2" : "-translate-y-full pb-2"}`} style={style}>
      <div className={align}>
        <div className="animate-rise">
          <PcTooltip pcId={pcId} />
        </div>
      </div>
    </div>
  );
}

function Legend() {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.75rem] text-ink-2">
      <li className="flex items-center gap-1.5"><Led tone="on" size={7} />Allumé (éclat = charge)</li>
      <li className="flex items-center gap-1.5"><Led tone="mid" size={7} />Silencieux</li>
      <li className="flex items-center gap-1.5"><Led tone="off" size={7} />Éteint</li>
      <li className="flex items-center gap-1.5"><Led tone="ink" isBlinking size={7} />Alerte</li>
    </ul>
  );
}

export function SchoolMap() {
  const [hovered, setHovered] = useState<string | null>(null);
  const selected = useStore(selectedPcStore);
  const names = useSnapshot(selectNames).split("|");
  const summary = useSnapshot(selectSummary);
  return (
    <Panel className="h-full" id="plan" index="01" title="L'école en direct" note="Chaque écran brille selon la charge de son processeur. Survolez un PC, cliquez pour le détail." aside={<Legend />}>
      {/* The LED panel clips to its rounded frame; the hotspots and the card sit outside the clip, so a
          card near the map's edge overflows onto the page instead of being cut. */}
      <div className="relative aspect-[112/54] w-full">
        <div className="absolute inset-0 overflow-hidden rounded-card border border-rule bg-night-0">
          <MapCanvas label={summary} />
          <RoomLabels />
        </div>
        {MONITORS.map((m, i) => (
          <Hotspot key={m.pcId} index={i} name={names[i]} isSelected={selected === m.pcId} onHover={setHovered} />
        ))}
        {hovered ? <TooltipLayer pcId={hovered} /> : null}
      </div>
    </Panel>
  );
}
