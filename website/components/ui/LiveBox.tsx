"use client";
// The live Labo B box, wired to the shared demo store: its screen, its knob, and a visually hidden
// aria-live mirror of the screen. Used by the box section and the dashboard (same state: closing Labo B
// from the dashboard shows "SALLE ETEINTE / BONNE NUIT" on the box, and the other way round).
import { useId } from "react";
import { BoxFront } from "@/components/ui/BoxFront";
import { Button } from "@/components/ui/Button";
import { OledFrame } from "@/components/ui/OledScreen";
import { boxSpeech, drawBoxScreen } from "@/lib/demo/box";
import { getState, pressKnob, setSound, turnKnob, useDemo } from "@/lib/demo/useDemo";
import type { OledDraw } from "@/components/ui/OledScreen";

/** Reads the store at draw time, so the 20 fps screen never re-renders React. */
export const drawLiveBox: OledDraw = (o, now, clock) => drawBoxScreen(o, getState(), now, clock);

export const LIVE_BOX_KNOB_LABEL = "Bouton de la boîte du Labo B. Les flèches gauche et droite le tournent, Entrée l'enfonce.";

export interface LiveBoxProps {
  readonly alt?: string;
  readonly priority?: boolean;
  readonly sizes?: string;
  readonly className?: string;
}

/** The front render with the live screen and the interactive knob. */
export function LiveBox({
  alt = "La boîte Ragnarok au mur du labo B : un boîtier noir mat avec un petit écran et un bouton rotatif.",
  priority = false, sizes, className = "",
}: LiveBoxProps) {
  const state = useDemo();
  const speechId = useId();
  return (
    <div className={className}>
      <BoxFront
        draw={drawLiveBox}
        knobSteps={state.box.steps}
        pressedAt={state.box.pressedAt}
        alt={alt}
        priority={priority}
        sizes={sizes}
        knob={{ onTurn: turnKnob, onPress: pressKnob, label: LIVE_BOX_KNOB_LABEL, describedBy: speechId }}
      />
      <p id={speechId} className="sr-only" aria-live="polite">{boxSpeech(state)}</p>
    </div>
  );
}

/** The live screen alone, big, in its bezel ("Son écran en vrai, en direct"). Decorative: LiveBox speaks it. */
export function LiveBoxScreen({ className = "" }: { readonly className?: string }) {
  return <OledFrame draw={drawLiveBox} hasGrid frameClassName={className} />;
}

/** "‹ Tourner · Appuyer · Tourner › · Son du bouton" pills under a live box. */
export function BoxControls({ className = "" }: { readonly className?: string }) {
  const { isSoundOn } = useDemo();
  return (
    <div className={`flex flex-wrap gap-2 ${className}`} role="group" aria-label="Commandes de la boîte du Labo B">
      <Button size="sm" onClick={() => turnKnob(-1)}>‹ Tourner</Button>
      <Button size="sm" onClick={() => pressKnob()}>Appuyer</Button>
      <Button size="sm" onClick={() => turnKnob(1)}>Tourner ›</Button>
      <Button size="sm" variant="toggle" aria-pressed={isSoundOn} onClick={() => setSound(!isSoundOn)}>
        Son du bouton
      </Button>
    </div>
  );
}
