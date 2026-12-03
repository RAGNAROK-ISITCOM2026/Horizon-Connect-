"use client";
// « Fonctionnement »: the four step buttons and the playback of one Labo A PC. Runs the local state machine
// (howMachine.ts) on the shared rAF loop, only while the screen is visible. It autoplays the first time it
// is seen (never with reduced motion) and never touches the shared demo store.
import { useEffect, useId, useReducer, useRef, type RefObject } from "react";
import { useInView } from "motion/react";
import { buttonClass } from "@/components/ui/Button";
import { CornerMarks, SpecList } from "@/components/ui/Technical";
import { formatCountdown } from "@/lib/copy";
import { useFrame } from "@/lib/hooks/useFrame";
import { useReducedMotionSafe } from "@/lib/hooks/useReducedMotionSafe";
import { HOW_CONTROLS, HOW_READINGS_LABEL, HOW_REGION_LABEL, stepCounter } from "@/components/story/howCopy";
import {
  HOW_START, chipFor, howProgress, howReducer, isHowOver, isHowTicking, ledFor, narrationFor, readingsFor, stepFill,
  warningLeftMs, type HowAction, type HowState, type HowStep,
} from "@/components/story/howMachine";
import { HowScreen } from "@/components/story/HowScreen";
import { HowSteps } from "@/components/story/HowSteps";
import { SweepValue } from "@/components/story/SweepValue";

const STEPS: readonly HowStep[] = [0, 1, 2, 3];
/** A frame gap longer than this (tab hidden, paused) counts as one short frame, not a jump. */
const MAX_FRAME_MS = 100;
/** The fixed nav is 64px tall: a screen hidden under it counts as out of view. */
const NAV_HEIGHT = 64;

/** Drives the reducer from the shared animation loop while the playback can change. */
function useHowPlayback(screenRef: RefObject<HTMLDivElement | null>, isReduced: boolean) {
  const [state, dispatch] = useReducer(howReducer, HOW_START);
  const isVisible = useInView(screenRef, { amount: 0.4 });
  const isActive = isVisible && (isHowTicking(state) || (!state.hasStarted && !isReduced));
  const lastFrame = useRef(0);

  useEffect(() => {
    if (isActive) lastFrame.current = 0;
  }, [isActive]);

  useFrame(
    (now) => {
      const dt = lastFrame.current ? Math.min(MAX_FRAME_MS, now - lastFrame.current) : 0;
      lastFrame.current = now;
      dispatch({ type: "tick", dt, canAutostart: !isReduced });
    },
    isActive,
    20,
  );
  return [state, dispatch] as const;
}

export function HowDemo() {
  const screenRef = useRef<HTMLDivElement>(null);
  const playRef = useRef<HTMLButtonElement>(null);
  const labelId = useId();
  const isReduced = useReducedMotionSafe();
  const [state, dispatch] = useHowPlayback(screenRef, isReduced);

  // On phones the screen sits below the steps: after a pick, bring what the step shows into view.
  const revealScreen = () => {
    const screen = screenRef.current;
    if (!screen) return;
    const { top, bottom } = screen.getBoundingClientRect();
    if (top < NAV_HEIGHT || bottom > window.innerHeight) screen.scrollIntoView({ block: "center", behavior: isReduced ? "auto" : "smooth" });
  };
  const pick = (step: HowStep) => {
    dispatch({ type: "pick", step });
    revealScreen();
  };
  // The warning card unmounts after either choice: move focus to the playback control so it is not lost.
  const answerWarning = (action: HowAction) => {
    dispatch(action);
    playRef.current?.focus({ preventScroll: true });
  };

  return (
    <div className="space-y-14 md:space-y-20">
      <HowSteps current={state.step} progress={howProgress(state)} fills={STEPS.map((s) => stepFill(state, s))} onPick={pick} />
      <div role="region" aria-labelledby={labelId} className="relative grid gap-8 p-4 sm:p-6 lg:grid-cols-12 lg:gap-10 lg:p-8">
        <CornerMarks />
        <p id={labelId} className="label-mono lg:col-span-12">
          {HOW_REGION_LABEL}
        </p>
        <div ref={screenRef} className="lg:col-span-7">
          <HowScreen
            chip={chipFor(state)}
            isWarning={state.step === 2 && !state.isKept}
            isOff={state.step === 3}
            countdown={formatCountdown(warningLeftMs(state))}
            led={ledFor(state)}
            isReduced={isReduced}
            onKeep={() => answerWarning({ type: "keep" })}
            onShutNow={() => answerWarning({ type: "shutNow" })}
          />
        </div>
        <HowReadout state={state} dispatch={dispatch} playRef={playRef} />
      </div>
    </div>
  );
}

interface HowReadoutProps {
  readonly state: HowState;
  readonly dispatch: (action: HowAction) => void;
  readonly playRef: RefObject<HTMLButtonElement | null>;
}

/** The agent's readings, the narration and the playback controls. */
function HowReadout({ state, dispatch, playRef }: HowReadoutProps) {
  const isPlayingNow = state.isPlaying && !isHowOver(state);
  const rows = readingsFor(state).map((r) => ({ label: r.label, value: <SweepValue text={r.value} tone={r.tone} /> }));
  return (
    <div className="flex flex-col gap-6 lg:col-span-5">
      <div className="flex items-center justify-between gap-4 border-b border-rule pb-3">
        <p className="label-mono">{HOW_READINGS_LABEL}</p>
        {/* Visual only: the current step is already exposed by aria-current on the step buttons. */}
        <p aria-hidden="true" className="label-mono tabular">
          {stepCounter(state.step)}
        </p>
      </div>
      <SpecList rows={rows} className="-mt-3" />
      {/* While it plays by itself it must not talk over a screen reader; what the visitor starts is announced. */}
      <p aria-live={state.isVisitorDriven ? "polite" : "off"} className="min-h-[4.8em] max-w-[44ch] text-[1.0625rem] leading-relaxed text-ink">
        {narrationFor(state)}
      </p>
      <div className="mt-auto flex flex-wrap gap-3">
        <button ref={playRef} type="button" className={buttonClass("ghost", "sm")} onClick={() => dispatch({ type: "toggle" })}>
          <PlayGlyph isPause={isPlayingNow} />
          {isPlayingNow ? HOW_CONTROLS.pause : HOW_CONTROLS.play}
        </button>
        <button type="button" className={buttonClass("ghost", "sm")} onClick={() => dispatch({ type: "replay" })}>
          {HOW_CONTROLS.replay}
        </button>
      </div>
    </div>
  );
}

/** Pixel-sharp play triangle / pause bars, drawn in CSS so the label stays the accessible name. */
function PlayGlyph({ isPause }: { readonly isPause: boolean }) {
  if (isPause) {
    return (
      <span aria-hidden="true" className="flex h-2.5 gap-[3px]">
        <span className="w-[3px] bg-current" />
        <span className="w-[3px] bg-current" />
      </span>
    );
  }
  return <span aria-hidden="true" className="h-2.5 w-2 bg-current [clip-path:polygon(0_0,100%_50%,0_100%)]" />;
}
