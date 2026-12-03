"use client";
// The top bar's OLED: the same 128×32 screen as the box on the classroom wall — mascot on the left, two
// status lines on the right, the "something is on" square top right. The draw callback reads the snapshot
// store directly at 20 fps, so the screen follows the stream without re-rendering React; only the spoken
// label (a string) re-renders, and only when its wording changes.
import { drawMascot } from "@/lib/client/oled/mascot";
import type { PixelBuffer } from "@/lib/client/oled/buffer";
import { snapshotStore } from "@/lib/client/live";
import { moodFor, oledLines, oledSpoken } from "@/lib/client/derive";
import { useSnapshot } from "@/lib/client/hooks/useLive";
import { OledScreen } from "@/components/ui/OledScreen";

const TEXT_X = 36;

function drawScreen(o: PixelBuffer, _now: number, clock: number): void {
  const snapshot = snapshotStore.get();
  const isAnyOn = (snapshot?.totals.pcsOn ?? 0) > 0;
  drawMascot(o, moodFor(snapshot), clock, isAnyOn);
  const [first, second] = oledLines(snapshot);
  o.text(TEXT_X, 5, first);
  for (let x = TEXT_X; x < 120; x += 2) o.set(x, 15);
  o.text(TEXT_X, 20, second);
  if (isAnyOn) o.fill([122, 2, 5, 5]);
  else o.frame([122, 2, 5, 5]);
}

export function BoxOled() {
  const spoken = useSnapshot(oledSpoken);
  return (
    <div className="oled-glow shrink-0 rounded-oled border border-rule bg-oled-black p-1.5">
      <OledScreen draw={drawScreen} hasGrid label={`Écran de la boîte${" "}: ${spoken}`} className="w-[192px] xl:w-[256px]" />
    </div>
  );
}
