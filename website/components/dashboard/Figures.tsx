"use client";
// Row 1 of the dashboard: the three Doto figures (square dots, the screen-pixel look) and the 18 LEDs.
// Only the "PCs still on" figure is cyan, because it counts things that are ON; the idle count and the
// energy estimate stay ink. The energy figure always shows its « ≈ » (it is an estimate, never a measurement).
import type { ReactNode } from "react";
import type { Room } from "@/lib/types";
import { allPcs, countIdle, countOn, kwhFor, PC_TOTAL } from "@/lib/demo/rooms";
import { formatKwh, NBSP } from "@/lib/copy";
import { Approx, DotMatrixText } from "@/components/ui/DotMatrixText";
import { PcStrip } from "@/components/ui/PcGlyph";
import { SweepValue } from "@/components/dashboard/SweepValue";

const LABEL_ON = "PC encore allumés";
const LABEL_IDLE = "inactifs, personne devant";
const LABEL_KWH = `kWh gaspillés d'ici 7${NBSP}h si on laisse tout allumé (estimation)`;

interface FigureProps {
  readonly label: string;
  readonly children: ReactNode;
}

/** dt before dd in the DOM (valid <dl>, read "label: value"); the figure is shown on top with flex-col-reverse. */
function Figure({ label, children }: FigureProps) {
  return (
    <div className="flex flex-col-reverse gap-3 border-t border-rule pt-5">
      <dt className="max-w-[30ch] text-data text-ink-2">{label}</dt>
      <dd className="flex items-baseline gap-3">{children}</dd>
    </div>
  );
}

export function Figures({ rooms }: { readonly rooms: readonly Room[] }) {
  const pcs = allPcs(rooms);
  const on = countOn(pcs);
  const idle = countIdle(pcs);
  return (
    <div>
      <dl className="grid gap-8 sm:grid-cols-3 sm:gap-6">
        <Figure label={LABEL_ON}>
          <DotMatrixText size="figure" isSquare isLive={on > 0}>
            <SweepValue value={String(on)} />
          </DotMatrixText>
          <span className="font-mono text-data text-ink-3">{`sur${NBSP}${PC_TOTAL}`}</span>
        </Figure>
        <Figure label={LABEL_IDLE}>
          <DotMatrixText size="figure" isSquare className="text-ink">
            <SweepValue value={String(idle)} />
          </DotMatrixText>
        </Figure>
        <Figure label={LABEL_KWH}>
          <DotMatrixText size="figure" isSquare className="text-ink">
            <Approx />
            <SweepValue value={formatKwh(kwhFor(idle))} />
          </DotMatrixText>
          <span className="font-mono text-data text-ink">kWh</span>
        </Figure>
      </dl>
      <PcStrip rooms={rooms} size="sm" hasLabels className="mt-8" />
    </div>
  );
}
