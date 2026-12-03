"use client";
// The 18 PCs as a row of LEDs grouped by room (the website's PcStrip, adapted to live data): lit cyan when
// on, mid when its last message is stale, hollow when off. Re-renders only when a LED changes.
import { SCHOOL, type Snapshot } from "@/lib/contract";
import { pcsInOrder } from "@/lib/client/derive";
import { useSnapshot } from "@/lib/client/hooks/useLive";

/** One character per PC in map order: "1" on, "s" stale, "0" off or unknown. */
const selectLeds = (s: Snapshot | null): string =>
  s ? pcsInOrder(s).map((pc) => (!pc || !pc.isOn ? "0" : pc.isStale ? "s" : "1")).join("") : "0".repeat(18);

const LED: Record<string, string> = {
  "1": "bg-oled shadow-[0_0_6px_rgb(143_216_255/0.7)]",
  s: "bg-oled-mid",
  "0": "border border-rule-strong",
};

function stripLabel(leds: string): string {
  let index = 0;
  const parts = SCHOOL.map((room) => {
    const on = [...leds.slice(index, (index += room.pcIds.length))].filter((c) => c !== "0").length;
    return `${room.name} ${on}/${room.pcIds.length}`;
  });
  return `PC allumés par salle${" "}: ${parts.join(", ")}.`;
}

export function PcLedStrip() {
  const leds = useSnapshot(selectLeds);
  let index = 0;
  return (
    <span role="img" aria-label={stripLabel(leds)} className="flex items-center gap-2.5">
      {SCHOOL.map((room) => (
        <span key={room.id} className="flex gap-[3px]" title={room.name}>
          {room.pcIds.map((id) => (
            <span key={id} className={`h-[7px] w-[7px] rounded-full transition-[background-color,box-shadow] duration-300 ${LED[leds[index++]] ?? LED["0"]}`} />
          ))}
        </span>
      ))}
    </span>
  );
}
