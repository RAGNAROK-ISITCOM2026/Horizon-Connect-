// The « Fonctionnement » playback: one Labo A PC, step by step. A local state machine ported from the
// prototype (ragnarok-site.html, "How it works"), deliberately separate from the shared demo store: playing
// it must never change the dashboard. Pure reducer + pure derivations, so it can be reasoned about (and
// tested) without React or a DOM.
import type { PcState } from "@/lib/types";
import { WARNING_MS } from "@/lib/demo/rooms";
import {
  HOW_CHIP, HOW_READING_LABEL, HOW_READING_VALUE, HOW_SAY, HOW_SAY_CHECKING, HOW_SAY_KEPT, minutesAgo,
} from "@/components/story/howCopy";

export type HowStep = 0 | 1 | 2 | 3;

/** How long each step plays before the next one (the warning lasts WARNING_MS: 5 "minutes" in 5 s). */
export const HOW_MS: readonly number[] = [4200, 5600, WARNING_MS, 0];
/** During step 2 the checks resolve one after the other. */
const JOB_CHECKED_MS = 1400;
const SESSION_CHECKED_MS = 2800;
/** Minutes without input when the playback starts; they grow by up to 5 during the warning. */
const IDLE_MINUTES = 40;

export interface HowState {
  readonly step: HowStep;
  /** Milliseconds spent in the current step. Runs only while playing, so Pause also stops the countdown. */
  readonly t: number;
  readonly isPlaying: boolean;
  /** The visitor picked this step: it stays (only the warning runs on to the shutdown, as it would for real). */
  readonly isHeld: boolean;
  /** « Le garder allumé » was pressed during the warning. */
  readonly isKept: boolean;
  readonly hasStarted: boolean;
  /** The visitor took control: from then on the narration is announced (aria-live polite). */
  readonly isVisitorDriven: boolean;
}

export const HOW_START: HowState = {
  step: 0, t: 0, isPlaying: false, isHeld: false, isKept: false, hasStarted: false, isVisitorDriven: false,
};

export type HowAction =
  | { readonly type: "tick"; readonly dt: number; readonly canAutostart: boolean }
  | { readonly type: "pick"; readonly step: HowStep }
  | { readonly type: "toggle" }
  | { readonly type: "replay" }
  | { readonly type: "keep" }
  | { readonly type: "shutNow" };

export const isHowOver = (s: HowState): boolean => s.isKept || s.step === 3;

/** Whether a frame tick can still change anything (lets the caller stop the shared rAF subscription). */
export function isHowTicking(s: HowState): boolean {
  if (!s.isPlaying || isHowOver(s)) return false;
  if (!s.isHeld || s.step === 2) return true;
  // A held step only needs time while its checks are still resolving.
  return s.step === 1 && s.t <= SESSION_CHECKED_MS;
}

function goTo(s: HowState, step: HowStep): HowState {
  return { ...s, step, t: 0, isKept: false, isPlaying: step === 3 ? false : s.isPlaying };
}

function tick(s: HowState, dt: number, canAutostart: boolean): HowState {
  if (!s.hasStarted) return canAutostart ? { ...s, hasStarted: true, isPlaying: true } : s;
  if (!s.isPlaying || isHowOver(s)) return s;
  const t = s.t + dt;
  const isStepDone = t >= HOW_MS[s.step] && (!s.isHeld || s.step === 2);
  return isStepDone ? goTo({ ...s, t }, (s.step + 1) as HowStep) : { ...s, t };
}

const VISITOR = { hasStarted: true, isVisitorDriven: true } as const;

export function howReducer(s: HowState, action: HowAction): HowState {
  switch (action.type) {
    case "tick":
      return tick(s, action.dt, action.canAutostart);
    case "pick":
      return goTo({ ...s, ...VISITOR, isHeld: true, isPlaying: true }, action.step);
    case "toggle":
      if (isHowOver(s)) return goTo({ ...s, ...VISITOR, isHeld: false, isPlaying: true }, 0);
      return { ...s, ...VISITOR, isHeld: false, isPlaying: !s.isPlaying };
    case "replay":
      return goTo({ ...s, ...VISITOR, isHeld: false, isPlaying: true }, 0);
    case "keep":
      return { ...s, ...VISITOR, isKept: true, isPlaying: false };
    case "shutNow":
      return goTo({ ...s, ...VISITOR }, 3);
  }
}

// ── Derived values (pure) ──

/** 0..1 across the four steps, for the glyph strip. */
export function howProgress(s: HowState): number {
  if (s.step === 3) return 1;
  return (s.step + Math.min(1, s.t / HOW_MS[s.step])) / 4;
}

/** 0..1 fill of one step's own segment (vertical strips on small screens). */
export function stepFill(s: HowState, step: HowStep): number {
  if (step < s.step || s.step === 3) return 1;
  if (step > s.step) return 0;
  return Math.min(1, s.t / HOW_MS[step]);
}

/** Demo-speed countdown source: milliseconds left in the warning. */
export const warningLeftMs = (s: HowState): number => Math.max(0, WARNING_MS - (s.step === 2 ? s.t : 0));

export function narrationFor(s: HowState): string {
  if (s.isKept) return HOW_SAY_KEPT;
  if (s.step === 1 && s.t < SESSION_CHECKED_MS) return HOW_SAY_CHECKING;
  return HOW_SAY[s.step];
}

/** The chip on the screen; null while the warning card or the black screen speaks instead. */
export function chipFor(s: HowState): { readonly text: string; readonly isLive: boolean } | null {
  if (s.isKept) return { text: HOW_CHIP.kept, isLive: false };
  if (s.step === 0) return { text: HOW_CHIP.idle, isLive: true };
  if (s.step === 1) return { text: HOW_CHIP.checking, isLive: true };
  return null;
}

/** The monitor's power LED, read by shape like every PC glyph on the page. */
export function ledFor(s: HowState): PcState {
  if (s.isKept) return "busy";
  if (s.step === 3) return "off";
  return s.step === 2 ? "warned" : "idle";
}

/** wait = not known yet (ink-3) · live = being read right now (cyan) · plain = settled (ink). */
export type ReadingTone = "wait" | "live" | "plain";

export interface HowReading {
  readonly label: string;
  readonly value: string;
  readonly tone: ReadingTone;
}

function checkReading(s: HowState, label: string, after: number, resolved: string): HowReading {
  if (s.step === 0) return { label, value: HOW_READING_VALUE.notChecked, tone: "wait" };
  const isChecked = s.step > 1 || s.t > after;
  if (!isChecked) return { label, value: HOW_READING_VALUE.checking, tone: "live" };
  return { label, value: resolved, tone: s.step === 1 ? "live" : "plain" };
}

export function readingsFor(s: HowState): readonly HowReading[] {
  const L = HOW_READING_LABEL;
  if (s.step === 3) {
    return [L.input, L.cpu, L.job, L.session].map((label): HowReading => ({ label, value: HOW_READING_VALUE.off, tone: "wait" }));
  }
  // Same 40 minutes as the chip and the narration; they only grow while the warning runs.
  const minutes = IDLE_MINUTES + (s.step === 2 ? Math.min(5, Math.floor(s.t / 1000)) : 0);
  const isInputLive = !s.isKept && (s.step === 0 || s.step === 2);
  return [
    { label: L.input, value: s.isKept ? HOW_READING_VALUE.justNow : minutesAgo(minutes), tone: isInputLive ? "live" : "plain" },
    { label: L.cpu, value: s.isKept ? HOW_READING_VALUE.cpuKept : HOW_READING_VALUE.cpuIdle, tone: s.step === 0 ? "live" : "plain" },
    checkReading(s, L.job, JOB_CHECKED_MS, HOW_READING_VALUE.noJob),
    checkReading(s, L.session, SESSION_CHECKED_MS, HOW_READING_VALUE.sessionOpen),
  ];
}
