"use client";
// The manager's page, as one night-1 panel, all from the shared demo store: whatever is switched off here is
// off in the opening, on the box, in the nav LEDs and in the finale.
// DOM order is the phone reading order (figures, map, suggestions, box, mascot + log) so focus order always
// matches what is read; on desktop the grid places the box beside the map and the log beside the suggestions.
import type { Room } from "@/lib/types";
import { hasChangedSchool } from "@/lib/demo/rooms";
import { dashboardNow, NBSP, NNBSP } from "@/lib/copy";
import { resetDemo, useDemo } from "@/lib/demo/useDemo";
import { Button } from "@/components/ui/Button";
import { Clock } from "@/components/ui/DotMatrixText";
import { BoxControls, LiveBox } from "@/components/ui/LiveBox";
import { CornerMarks } from "@/components/ui/Technical";
import { BuddyBubble, TonightLog } from "@/components/dashboard/Buddy";
import { Figures } from "@/components/dashboard/Figures";
import { SchoolMap } from "@/components/dashboard/SchoolMap";
import { Suggestions } from "@/components/dashboard/Suggestions";

const DEMO_CHIP = `Données de démo · 5${NBSP}min durent 5${NBSP}s`;
const BOX_TITLE = "La boîte du labo B";
const BOX_NOTE = `Chaque salle a sa boîte${NNBSP}; celle-ci est accrochée au labo B. Faites glisser le bouton pour le tourner, touchez-le pour appuyer.`;

function TopBar() {
  return (
    <div className="flex flex-col gap-4 border-b border-rule pb-6 md:flex-row md:items-center md:justify-between">
      <p className="label-mono text-ink-2">
        {"CE SOIR · "}
        <Clock time="22:00" />
        {", ÉCOLE FERMÉE"}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        {/* Cyan because the simulation is live; it is a chip, not a button. */}
        <span className="rounded-full border border-oled-line bg-oled-soft px-3 py-1.5 font-mono text-[0.75rem] text-oled">{DEMO_CHIP}</span>
        <Button size="sm" onClick={() => resetDemo()}>Réinitialiser la démo</Button>
      </div>
    </div>
  );
}

function BoxColumn() {
  return (
    <div className="flex flex-col gap-5">
      <h3 className="text-h3 font-medium text-ink">{BOX_TITLE}</h3>
      {/* Side padding keeps the box's cyan halo inside the panel. */}
      <div className="px-[9%]">
        <LiveBox sizes="(min-width: 1024px) 26vw, 80vw" />
      </div>
      <BoxControls />
      <p className="text-data text-ink-2">{BOX_NOTE}</p>
    </div>
  );
}

function NowLine({ rooms }: { readonly rooms: readonly Room[] }) {
  return <p className="mb-6 font-mono text-data text-ink-2">{dashboardNow(rooms, hasChangedSchool(rooms))}</p>;
}

export function DashboardPanel() {
  const state = useDemo();
  return (
    <>
      <NowLine rooms={state.rooms} />
      <div className="relative rounded-panel border border-rule bg-night-1 p-5 sm:p-8 lg:p-10">
        <CornerMarks />
        <TopBar />
        <div className="pt-8">
          <Figures rooms={state.rooms} />
        </div>
        <div className="mt-12 grid gap-12 lg:grid-cols-12 lg:gap-x-6 lg:gap-y-14">
          <div className="lg:col-span-8 lg:row-start-1">
            <SchoolMap rooms={state.rooms} />
          </div>
          <div className="lg:col-span-7 lg:row-start-2">
            <Suggestions rooms={state.rooms} />
          </div>
          <div className="lg:col-span-4 lg:col-start-9 lg:row-start-1 lg:border-l lg:border-rule lg:pl-6">
            <BoxColumn />
          </div>
          <div className="flex flex-col gap-10 lg:col-span-5 lg:col-start-8 lg:row-start-2 lg:border-l lg:border-rule lg:pl-6">
            <BuddyBubble state={state} />
            <TonightLog log={state.log} />
          </div>
        </div>
      </div>
    </>
  );
}
