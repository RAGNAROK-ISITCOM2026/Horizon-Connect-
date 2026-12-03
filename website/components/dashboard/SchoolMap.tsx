"use client";
// The dashboard map: the same LED school as the opening, live from the store, with one real <button> laid over
// each room. The box has the world's exact aspect (1120 × 540), so roomRectPercent() lands on the drawn rooms
// without measuring anything. Under the map, each room as text: its PCs by shape, its summary and its estimate.
import type { Room } from "@/lib/types";
import { countIdle, kwhFor, pcState } from "@/lib/demo/rooms";
import { approxKwh, mapLabel, roomSummary, schoolLabel } from "@/lib/copy";
import { roomRectPercent, WORLD } from "@/lib/school/geometry";
import { actOnRoom } from "@/lib/demo/useDemo";
import { DotSchool } from "@/components/ui/DotSchool";
import { CornerMarks } from "@/components/ui/Technical";
import { PcGlyph } from "@/components/ui/PcGlyph";

const MAP_ASPECT = WORLD.w / WORLD.h;
const TITLE = "L'école la nuit";
const NOTE = "Le bâtiment de l'ouverture, en direct. Touchez une salle pour agir.";

interface RoomProps {
  readonly room: Room;
  readonly index: number;
}

/** A transparent hit area over a drawn room. Focus shows ink corner brackets plus a faint outline. */
function RoomButton({ room, index }: RoomProps) {
  const r = roomRectPercent(index, MAP_ASPECT);
  return (
    <button
      type="button"
      aria-label={mapLabel(room)}
      onClick={() => actOnRoom(index)}
      className="group absolute min-h-11 rounded-chip transition-colors duration-150 ease-relay hover:bg-white/[0.03] focus-visible:bg-white/[0.05] focus-visible:outline-1 focus-visible:outline-offset-0 focus-visible:outline-ink/40"
      style={{ left: `${r.left}%`, top: `${r.top}%`, width: `${r.width}%`, height: `${r.height}%` }}
    >
      <CornerMarks className="text-ink opacity-0 transition-opacity duration-150 group-hover:opacity-60 group-focus-visible:opacity-100" />
      {/* A drawing annotation, not the name: the button's aria-label already says it. */}
      <span aria-hidden="true" className="absolute left-2 top-1.5 hidden font-mono text-[10px] uppercase tracking-[0.14em] text-ink-2 md:block">
        {room.oledName}
      </span>
    </button>
  );
}

function RoomRow({ room }: { readonly room: Room }) {
  const idle = countIdle(room.pcs);
  return (
    <li className="flex flex-col gap-2 border-t border-rule pt-3">
      <span className="font-mono text-data text-ink">{room.name}</span>
      <span className="flex items-center gap-1.5" aria-hidden="true">
        {room.pcs.map((pc, j) => (
          <PcGlyph key={j} state={pcState(pc)} size="md" delayMs={j * 120} />
        ))}
      </span>
      <span className="text-data text-ink-2">
        {roomSummary(room)}
        {idle > 0 ? <span className="font-mono text-ink">{` · ${approxKwh(kwhFor(idle))}`}</span> : null}
      </span>
    </li>
  );
}

export function SchoolMap({ rooms }: { readonly rooms: readonly Room[] }) {
  return (
    <div>
      <h3 className="text-h3 font-medium text-ink">{TITLE}</h3>
      <p className="mt-1 text-data text-ink-2">{NOTE}</p>
      <div className="relative mt-5 aspect-[112/54] w-full overflow-hidden rounded-card border border-rule bg-night-0">
        <DotSchool rooms={rooms} label={schoolLabel(rooms)} className="absolute inset-0" />
        {rooms.map((room, i) => (
          <RoomButton key={room.id} room={room} index={i} />
        ))}
      </div>
      <ul className="mt-6 grid gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Les salles">
        {rooms.map((room) => (
          <RoomRow key={room.id} room={room} />
        ))}
      </ul>
    </div>
  );
}
