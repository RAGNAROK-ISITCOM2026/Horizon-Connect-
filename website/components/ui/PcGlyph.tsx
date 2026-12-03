// PC state glyphs. States read by SHAPE as well as colour (never colour alone):
// off = hollow dot (dot-dim ring) · idle = solid cyan dot, breathing · busy (in use or long job) = solid cyan
// square with a 1px ink frame ("protected") · warned = cyan dot blinking while the user's countdown runs.
// Server-safe: animations are CSS (frozen by the global reduced-motion rule).
import type { PcState, Room } from "@/lib/types";
import { allPcs, countOn, pcState } from "@/lib/demo/rooms";
import { pcCount } from "@/lib/copy";

export type GlyphSize = "xs" | "sm" | "md" | "lg";

const SIZE_PX: Record<GlyphSize, number> = { xs: 4, sm: 6, md: 10, lg: 16 };

export const PC_STATE_LABEL: Record<PcState, string> = {
  off: "Éteint",
  idle: "Allumé, inutilisé",
  busy: "Allumé et utilisé, ou tâche en cours",
  warned: "Utilisateur prévenu",
};

export interface PcGlyphProps {
  readonly state: PcState;
  readonly size?: GlyphSize;
  /** Phase offset for the breathing, so a row does not pulse in lockstep (index × 120 ms). */
  readonly delayMs?: number;
  readonly className?: string;
}

export function PcGlyph({ state, size = "sm", delayMs = 0, className = "" }: PcGlyphProps) {
  const px = SIZE_PX[size];
  const style = { width: px, height: px, animationDelay: `${delayMs}ms` };
  const shape: Record<PcState, string> = {
    off: "rounded-full border border-rule-strong",
    idle: "rounded-full bg-oled shadow-[0_0_6px_rgb(143_216_255/0.7)] animate-breathe",
    busy: "bg-oled outline outline-1 outline-offset-1 outline-ink",
    warned: "rounded-full bg-oled shadow-[0_0_6px_rgb(143_216_255/0.7)] animate-led-blink",
  };
  return <span aria-hidden="true" className={`inline-block shrink-0 ${shape[state]} ${className}`} style={style} />;
}

export interface PcStripProps {
  readonly rooms: readonly Room[];
  readonly size?: GlyphSize;
  /** Show the short room names under each group (dashboard, finale). */
  readonly hasLabels?: boolean;
  readonly className?: string;
}

/** "7 PC allumés sur 18 : Labo A 1, Labo B 4, CDI 1, Administration 1." */
export function stripLabel(rooms: readonly Room[]): string {
  const on = countOn(allPcs(rooms));
  const perRoom = rooms.filter((room) => countOn(room.pcs) > 0).map((room) => `${room.name} ${countOn(room.pcs)}`);
  return `${pcCount(on)} ${on > 1 ? "allumés" : "allumé"} sur 18${perRoom.length ? ` : ${perRoom.join(", ")}` : ""}.`;
}

/** The 18 PCs of the demo school as a row of LEDs, grouped by room. */
export function PcStrip({ rooms, size = "sm", hasLabels = false, className = "" }: PcStripProps) {
  const gap = size === "lg" ? "gap-2" : size === "md" ? "gap-1.5" : "gap-1";
  let index = 0;
  return (
    <div role="img" aria-label={stripLabel(rooms)} className={`flex flex-wrap items-start gap-x-3 gap-y-2 ${className}`}>
      {rooms.map((room) => (
        <div key={room.id} className="flex flex-col items-start gap-1.5">
          <div className={`flex ${gap}`}>
            {room.pcs.map((pc, j) => (
              <PcGlyph key={j} state={pcState(pc)} size={size} delayMs={(index++ % 18) * 120} />
            ))}
          </div>
          {hasLabels ? <span className="label-mono text-[10px]" aria-hidden="true">{room.oledName}</span> : null}
        </div>
      ))}
    </div>
  );
}

/** Legend of the three shapes (dashboard). */
export function PcLegend({ className = "" }: { readonly className?: string }) {
  const states: readonly PcState[] = ["off", "idle", "busy"];
  return (
    <ul className={`flex flex-wrap gap-x-6 gap-y-2 text-data text-ink-2 ${className}`}>
      {states.map((state) => (
        <li key={state} className="flex items-center gap-2">
          <PcGlyph state={state} size="md" />
          {PC_STATE_LABEL[state]}
        </li>
      ))}
    </ul>
  );
}
