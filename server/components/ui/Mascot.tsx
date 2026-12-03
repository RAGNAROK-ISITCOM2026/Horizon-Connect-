"use client";
// COPY of website/components/ui/Mascot.tsx (owner: website) — change it there first.
// The mascot alone, in its 32×32 pixel box (mood cards, the dashboard bubble, the finale, the footer).
// Drawn with the exact prototype routine; never sad, never angry.
import type { Mood } from "@/lib/client/oled/mascot";
import { drawMascot } from "@/lib/client/oled/mascot";
import { OledScreen } from "@/components/ui/OledScreen";

export interface MascotProps {
  readonly mood: Mood;
  /** Antenna light; defaults to "awake unless asleep". */
  readonly isLit?: boolean;
  /** false freezes the animation (mood cards animate only on hover/focus). */
  readonly isPlaying?: boolean;
  /** Black screen behind (true) or transparent on the card (false, default). */
  readonly hasScreen?: boolean;
  readonly label?: string;
  /** Size comes from the width you give it (e.g. "w-24" = ×3, "w-32" = ×4, "w-48" = ×6, "w-64" = ×8). */
  readonly className?: string;
}

export function Mascot({ mood, isLit, isPlaying = true, hasScreen = false, label, className = "w-24" }: MascotProps) {
  const lit = isLit ?? mood !== "sleep";
  return (
    <OledScreen
      width={32}
      height={32}
      dark={hasScreen ? "#000000" : null}
      isPlaying={isPlaying}
      label={label}
      className={className}
      draw={(o, _now, clock) => drawMascot(o, mood, clock, lit)}
    />
  );
}
