"use client";
// FINALE · « Bonne nuit ». One big action puts the whole school to sleep: the store closes one window after the
// other (FINALE_STEP_MS), and the LED school below shows it. When the last idle PC goes out, a scan line
// crosses the grid, « BONNE NUIT » is spelt with the grid's own dots for 1.2 s, then it dissolves into stars.
// Administration stays cyan: its backup keeps running, and Ragnarok never touches a long job.
// Every sentence and the button label come from finaleView() (lib/demo/narration.ts).
import { useEffect, useRef, useState } from "react";
import { motion, useInView } from "motion/react";
import type { DemoState, Mood } from "@/lib/types";
import { finaleView, type FinaleView } from "@/lib/demo/narration";
import { schoolLabel } from "@/lib/copy";
import { EASE_RELAY } from "@/lib/motion";
import { closeSchool, useDemo } from "@/lib/demo/useDemo";
import { useReducedMotionSafe } from "@/lib/hooks/useReducedMotionSafe";
import { Button } from "@/components/ui/Button";
import { DotMatrixText } from "@/components/ui/DotMatrixText";
import { DotSchool } from "@/components/ui/DotSchool";
import { Mascot } from "@/components/ui/Mascot";

const SWEEP_MS = 700;
const MESSAGE_MS = 1200;
const GOODNIGHT = "BONNE NUIT";

type Phase = "idle" | "sweep" | "message" | "done";

/** Mood ladder from the prototype: working while closing, asleep when done (happy just after), watching while waiting. */
function finaleMood(state: DemoState, view: FinaleView): Mood {
  if (state.closingLeft > 0) return "work";
  // The store clears `said` when its time is up, so a non-null message is still current.
  if (view.isAsleep) return state.said?.mood === "happy" ? "happy" : "sleep";
  if (view.isDisabled) return "look";
  return "awake";
}

/**
 * Plays scan line → « BONNE NUIT » → stars once per falling-asleep, and only while the section is on screen
 * (closing everything from the dashboard should not spend the moment off screen). Never with reduced motion.
 */
function useGoodnightPhase(isAsleep: boolean, isInView: boolean, isReduced: boolean): Phase {
  const [phase, setPhase] = useState<Phase>("idle");
  const hasPlayed = useRef(false);
  const shouldPlay = isAsleep && isInView && !isReduced;

  useEffect(() => {
    if (!isAsleep) hasPlayed.current = false;
  }, [isAsleep]);

  useEffect(() => {
    if (!shouldPlay || hasPlayed.current) return;
    hasPlayed.current = true;
    const timers = [
      setTimeout(() => setPhase("sweep"), 0),
      setTimeout(() => setPhase("message"), SWEEP_MS),
      setTimeout(() => setPhase("done"), SWEEP_MS + MESSAGE_MS),
    ];
    return () => {
      timers.forEach(clearTimeout);
      // Interrupted (scrolled away, or woken up): never leave the message stuck on the grid.
      setPhase("done");
    };
  }, [shouldPlay]);

  return isAsleep ? phase : "idle";
}

function ScanLine() {
  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0"
      initial={{ y: "-100%" }}
      animate={{ y: "0%" }}
      transition={{ duration: SWEEP_MS / 1000, ease: EASE_RELAY }}
    >
      <div className="absolute inset-x-0 bottom-0 h-24 bg-linear-to-b from-transparent to-white/[0.06]" />
      <div className="absolute inset-x-0 bottom-0 h-px bg-ink shadow-[0_0_12px_rgb(242_240_235/0.6)]" />
    </motion.div>
  );
}

export function Finale() {
  const state = useDemo();
  const view = finaleView(state);
  const sectionRef = useRef<HTMLElement>(null);
  const isInView = useInView(sectionRef, { amount: 0.35 });
  const isReduced = useReducedMotionSafe();
  const phase = useGoodnightPhase(view.isAsleep, isInView, isReduced);

  const onAct = () => {
    // aria-disabled (not disabled) keeps the button focusable, so the click must be ignored here.
    if (view.isDisabled) return;
    closeSchool();
  };

  return (
    <section
      ref={sectionRef}
      id="bonne-nuit"
      aria-labelledby="bonne-nuit-titre"
      className="column-rules relative flex min-h-svh flex-col overflow-clip border-t border-rule pt-24 md:pt-32"
    >
      <div className="shell relative z-10 flex flex-col items-center text-center">
        <div className="oled-glow rounded-oled border border-rule bg-oled-black p-3">
          <Mascot mood={finaleMood(state, view)} hasScreen className="w-48 sm:w-64" />
        </div>
        <h2 id="bonne-nuit-titre" className="mt-10 text-ink">
          <DotMatrixText size="l">{view.title}</DotMatrixText>
        </h2>
        <p aria-live="polite" className="mt-6 min-h-[4.5em] max-w-[44ch] text-lede text-ink-2">
          {view.line}
        </p>
        <Button
          variant={view.isAction ? "action" : "ghost"}
          size="lg"
          aria-disabled={view.isDisabled}
          onClick={onAct}
          className="mt-8 max-sm:w-full max-sm:whitespace-normal max-sm:py-3"
        >
          {view.buttonLabel}
        </Button>
      </div>

      <div
        className="relative mx-auto mt-auto pt-12"
        style={{ width: "min(100%, 1400px, max(600px, calc((100svh - 360px) * 2.074)))" }}
      >
        <div className="relative overflow-hidden">
          <DotSchool
            rooms={state.rooms}
            stars={view.darkness}
            message={phase === "message" ? GOODNIGHT : null}
            label={schoolLabel(state.rooms)}
            className="aspect-[112/54] w-full"
          />
          {phase === "sweep" ? <ScanLine /> : null}
          {/* Melts the top of the panel into the page. Kept under 18 % of the height: the message is drawn from there. */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[12%] bg-linear-to-b from-night-0 to-transparent" />
        </div>
      </div>
    </section>
  );
}
