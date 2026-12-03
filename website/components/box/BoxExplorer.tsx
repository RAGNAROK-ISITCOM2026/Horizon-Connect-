"use client";
// Row 1 of « La boîte »: the 3D stage (7 columns) and its side panel (5 columns). Owns the two view toggles,
// so the panel's buttons drive the stage, and lists in the DOM what the 3D callouts show.
import { useState } from "react";
import { SpecList } from "@/components/ui/Technical";
import { BoxStage } from "@/components/box/BoxStage";
import { BoxPanel } from "@/components/box/BoxPanel";
import { EXPLODED_PARTS, INSIDE_CALLOUTS } from "@/components/box/copy";

/** Under the stage, the full text of the callouts (which are aria-hidden and shortened on phones). */
function StageLegend({ isGhost, isExploded }: { readonly isGhost: boolean; readonly isExploded: boolean }) {
  if (isExploded) {
    return (
      <section aria-label="Les huit pièces de la boîte" className="mt-6">
        <SpecList
          rows={EXPLODED_PARTS.map((p) => ({
            label: `${p.index} · ${p.name}`,
            value: <span className="font-sans text-[0.9375rem] text-ink-2">{p.text}</span>,
          }))}
        />
      </section>
    );
  }
  if (isGhost) {
    // On wide screens the callouts beside the model carry the full text; this list is for screen readers there.
    return (
      <ul aria-label="Ce qu'on voit dans la boîte" className="mt-6 divide-y divide-rule border-y border-rule md:sr-only">
        {INSIDE_CALLOUTS.map((c) => (
          <li key={c.part} className="label-mono py-3 text-ink-2">{c.text}</li>
        ))}
      </ul>
    );
  }
  return null;
}

export function BoxExplorer() {
  const [isGhost, setIsGhost] = useState(false);
  const [isExploded, setIsExploded] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [is3d, setIs3d] = useState(true);
  const interact = (): void => setHasInteracted(true);

  return (
    <div className="grid gap-10 lg:grid-cols-12 lg:gap-6">
      <div className="lg:col-span-7">
        <BoxStage
          isGhost={isGhost}
          isExploded={isExploded}
          canDrift={!hasInteracted}
          onInteract={interact}
          on3dChange={setIs3d}
        />
        {is3d ? <StageLegend isGhost={isGhost} isExploded={isExploded} /> : null}
      </div>
      <BoxPanel
        className="lg:col-span-5"
        isGhost={isGhost}
        isExploded={isExploded}
        is3d={is3d}
        onToggleGhost={() => {
          interact();
          setIsGhost((v) => !v);
        }}
        onToggleExploded={() => {
          interact();
          setIsExploded((v) => !v);
        }}
      />
    </div>
  );
}
