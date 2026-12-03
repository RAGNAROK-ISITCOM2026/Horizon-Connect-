"use client";
// The formula applied to the demo school right now: follows the shared store, so closing a room on the
// dashboard changes this line. Not an aria-live region on purpose: it would speak every time another
// section changes the demo, far from where the visitor is.
import { NNBSP, energyLine } from "@/lib/copy";
import { allPcs, countIdle } from "@/lib/demo/rooms";
import { useDemo } from "@/lib/demo/useDemo";

export function LiveEnergyLine() {
  const state = useDemo();
  const idle = countIdle(allPcs(state.rooms));
  return (
    <p className="max-w-[62ch] text-lede text-ink-2">
      <span className="mr-3 inline-flex translate-y-[-0.15em] items-center gap-2 align-middle">
        <span aria-hidden="true" className="h-1.5 w-1.5 animate-breathe rounded-full bg-oled" />
        <span className="label-mono">En direct</span>
      </span>
      {`L'école de démo, en ce moment${NNBSP}: `}
      <span className="font-mono text-[0.9em] text-oled tabular">{energyLine(idle)}</span>
      {" d'ici demain matin."}
    </p>
  );
}
