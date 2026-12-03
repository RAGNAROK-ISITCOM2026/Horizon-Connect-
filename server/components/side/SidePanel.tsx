"use client";
// Beside the map: the selected PC in detail (live sparkline from the stream, current values), or, when no
// PC is selected, the five rooms at a glance. Both read only their own slice of the snapshot.
import { pcLabel, SCHOOL, type Snapshot } from "@/lib/contract";
import { formatKw, formatPercent, formatPricePerKwh, formatTemp, NBSP, withUnit } from "@/lib/client/format";
import { priceAt, roomNameOf, roomStats } from "@/lib/client/derive";
import { selectedPcStore } from "@/lib/client/uiState";
import { useStore } from "@/lib/client/store";
import { useSnapshot, useTrail } from "@/lib/client/hooks/useLive";
import { DotText, RollValue } from "@/components/ui/DotFigure";
import { Led, Panel, Waiting } from "@/components/ui/Panel";
import { PixelIcon } from "@/components/ui/Technical";
import { PcFacts, pcStateText, usePcView } from "@/components/map/PcTooltip";
import { Sparkline } from "@/components/side/Sparkline";

function PcDetail({ pcId }: { readonly pcId: string }) {
  const view = usePcView(pcId);
  const trail = useTrail(pcId);
  const pc = view?.pc ?? null;
  const isOn = Boolean(pc?.isOn);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="label-mono">{roomNameOf(pcId)}</p>
          <p className="mt-1 flex items-center gap-2">
            <Led tone={isOn ? (pc?.isStale ? "mid" : "on") : "off"} isBreathing={isOn && !pc?.isStale} />
            <span className="text-[1.125rem] font-medium text-ink">{pcLabel(pcId)}</span>
            <span className="text-[0.8125rem] text-ink-2">{pcStateText(pc)}</span>
          </p>
        </div>
        <button type="button" onClick={() => selectedPcStore.set(null)} className="grid h-9 w-9 place-items-center rounded-full border border-white/20 text-ink-2 transition-colors hover:border-white/50 hover:text-ink" aria-label="Fermer le détail du PC">
          <PixelIcon name="close" size={10} />
        </button>
      </div>
      <div className="grid grid-cols-2 gap-4 border-y border-rule py-4">
        <div>
          <p className="label-mono">Processeur</p>
          <DotText size="big" isSquare isLive={isOn} className="mt-2 block"><RollValue value={isOn ? formatPercent(pc?.cpuPercent ?? null) : "—"} /></DotText>
        </div>
        <div>
          <p className="label-mono">Température</p>
          <DotText size="big" isSquare className="mt-2 block"><RollValue value={isOn ? formatTemp(pc?.tempC ?? null) : "—"} /></DotText>
        </div>
      </div>
      <Sparkline samples={trail} />
      {view ? <PcFacts view={view} /> : <Waiting />}
      {view && view.alerts.length > 0 ? (
        <ul className="flex flex-col gap-1.5 text-[0.8125rem] text-ink">
          {view.alerts.map((message) => (
            <li key={message} className="flex items-start gap-2"><Led tone="ink" isBlinking size={6} className="mt-1.5" />{message}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** One line per room: "on/total|kW|max temp|hottest PC". */
const selectRooms = (s: Snapshot | null): string =>
  s
    ? roomStats(s).map((r) => [r.on, r.total, formatKw(r.watts), r.maxTempC === null ? "" : formatTemp(r.maxTempC), r.hottestPcId ? pcLabel(r.hottestPcId) : ""].join(";")).join("|")
    : "";

/** "on|total|kW|price" for the whole school. */
const selectSchool = (s: Snapshot | null): string | null =>
  s ? `${s.totals.pcsOn}|${s.totals.pcsTotal}|${formatKw(s.totals.watts)}|${formatPricePerKwh(priceAt(s.settings, Date.parse(s.at)))}` : null;

/** The bottom line of the rooms list: the whole school, and the price the costs are computed with. */
function SchoolTotal() {
  const raw = useSnapshot(selectSchool);
  if (!raw) return null;
  const [on, total, kw, price] = raw.split("|");
  return (
    <div className="mt-auto grid grid-cols-[1fr_auto] gap-y-1 rounded-card border border-rule bg-night-0/60 px-4 py-3">
      <span className="label-mono">École entière</span>
      <span className="font-mono text-[0.8125rem] text-oled tabular">{withUnit(kw, "kW")}</span>
      <span className="text-[0.8125rem] text-ink-2">{`${on} PC allumés sur ${total}`}</span>
      <span className="text-right font-mono text-[0.75rem] text-ink-3">{`${price}${NBSP}€/kWh`}</span>
    </div>
  );
}

function RoomsOverview() {
  const raw = useSnapshot(selectRooms);
  if (!raw) return <Waiting />;
  const rows = raw.split("|").map((line) => line.split(";"));
  return (
    <>
    <ul className="mb-4 flex flex-col">
      {SCHOOL.map((room, i) => {
        const [on, total, kw, temp, hottest] = rows[i];
        const count = Number(on);
        return (
          <li key={room.id} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 border-t border-rule py-3 first:border-t-0">
            <span className="text-ink">{room.name}</span>
            <span className={`font-mono text-[0.8125rem] tabular ${count > 0 ? "text-oled" : "text-ink-3"}`}>{withUnit(kw, "kW")}</span>
            <span className="flex items-center gap-[3px]" aria-label={`${on} PC allumés sur ${total}`} role="img">
              {room.pcIds.map((id, j) => <Led key={id} tone={j < count ? "on" : "off"} size={7} />)}
              <span className="ml-2 font-mono text-[0.75rem] text-ink-3">{`${on}/${total}`}</span>
            </span>
            <span className="text-right font-mono text-[0.75rem] text-ink-3">{temp ? `${temp} · ${hottest}` : "—"}</span>
          </li>
        );
      })}
    </ul>
    <SchoolTotal />
    </>
  );
}

export function SidePanel() {
  const selected = useStore(selectedPcStore);
  return (
    <Panel
      className="h-full"
      id="detail"
      index="02"
      title={selected ? "PC sélectionné" : "Les salles"}
      note={selected ? "Ses dernières minutes, en direct." : "Choisissez un PC sur le plan pour son détail."}
    >
      {selected ? <PcDetail key={selected} pcId={selected} /> : <RoomsOverview />}
    </Panel>
  );
}
