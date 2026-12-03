"use client";
// The mascot speaking for the whole school, and tonight's log. The bubble depends on time as well as state
// (a message fades after a few seconds), so it is re-evaluated at 4 fps from the shared frame loop, reading
// the store with getState(): React re-renders only when the sentence or the mood actually changes.
import { useRef, useState } from "react";
import { useInView } from "motion/react";
import type { DemoState } from "@/lib/types";
import { buddyState, type Speech } from "@/lib/demo/narration";
import { getState } from "@/lib/demo/useDemo";
import { useFrame } from "@/lib/hooks/useFrame";
import { Mascot } from "@/components/ui/Mascot";
import { PcLegend } from "@/components/ui/PcGlyph";

const LOG_TITLE = "Ce soir, jusqu'ici";

function useBuddySpeech(initial: Speech, isActive: boolean): Speech {
  const [speech, setSpeech] = useState<Speech>(initial);
  useFrame((now) => {
    const next = buddyState(getState(), now);
    setSpeech((prev) => (prev.text === next.text && prev.mood === next.mood ? prev : next));
  }, isActive, 4);
  return speech;
}

export function BuddyBubble({ state }: { readonly state: DemoState }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const isVisible = useInView(boxRef, { margin: "200px 0px" });
  // Time 0 for the first render: deterministic, so the prerendered HTML matches hydration.
  const speech = useBuddySpeech(buddyState(state, 0), isVisible);
  return (
    <div ref={boxRef} className="flex flex-col gap-4 sm:flex-row sm:items-start">
      <div className="oled-glow w-fit shrink-0 rounded-oled border border-rule bg-oled-black p-2">
        <Mascot mood={speech.mood} hasScreen className="w-24" />
      </div>
      <div className="relative min-w-0 flex-1 rounded-card border border-rule bg-night-2 p-4">
        {/* The bubble's tail, pointing at the mascot (left on desktop, up on phones). */}
        <span aria-hidden="true" className="absolute -top-[5px] left-6 h-2 w-2 rotate-45 border-l border-t border-rule bg-night-2 sm:-left-[5px] sm:top-6 sm:border-b sm:border-t-0" />
        <p aria-live="polite" className="text-ink">{speech.text}</p>
      </div>
    </div>
  );
}

/** Newest first, in ink; older lines in ink-3. At most six lines (the store caps it). */
export function TonightLog({ log }: { readonly log: readonly string[] }) {
  return (
    <div>
      <h3 className="text-h3 font-medium text-ink">{LOG_TITLE}</h3>
      <ol className="mt-4 flex flex-col gap-2 font-mono text-data">
        {log.map((line, i) => (
          // Index keys: lines can repeat and the oldest drop off; nothing here animates or holds state.
          <li key={i} className={`flex gap-3 ${i === 0 ? "text-ink" : "text-ink-3"}`}>
            <span aria-hidden="true" className="text-ink-3">{i === 0 ? "›" : "·"}</span>
            <span className="min-w-0">{line}</span>
          </li>
        ))}
      </ol>
      <PcLegend className="mt-8 border-t border-rule pt-5" />
    </div>
  );
}
