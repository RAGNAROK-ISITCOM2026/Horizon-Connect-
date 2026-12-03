"use client";
// The fake monochrome desktop of the Labo A PC: an unsaved essay, a status chip, the shutdown warning
// (step 3) and the old-tube switch-off (step 4: the picture collapses to a line, then to black, 420ms).
// Under 640px the screen is portrait (4:5) so the warning card fits inside it at 360px.
import { useId } from "react";
import { AnimatePresence, motion, type TargetAndTransition } from "motion/react";
import type { PcState } from "@/lib/types";
import { buttonClass } from "@/components/ui/Button";
import { PC_STATE_LABEL, PcGlyph } from "@/components/ui/PcGlyph";
import { EASE_RELAY } from "@/lib/motion";
import { HOW_MACHINE_LABEL, HOW_SCREEN_OFF, HOW_WARNING, HOW_WINDOW_TITLE } from "@/components/story/howCopy";

const TUBE_ON: TargetAndTransition = { scaleX: 1, scaleY: 1, opacity: 1, transition: { duration: 0.3, ease: EASE_RELAY } };
const TUBE_OFF: TargetAndTransition = {
  scaleY: [1, 0.006, 0.006],
  scaleX: [1, 1, 0],
  opacity: [1, 1, 0],
  transition: { duration: 0.42, times: [0, 0.55, 1], ease: "easeIn" },
};
const FADE_OFF: TargetAndTransition = { opacity: 0, transition: { duration: 0.42 } };
// The bright scan line that flashes while the picture collapses, then shrinks to a point.
const LINE_OFF: TargetAndTransition = {
  opacity: [0, 0, 1, 0],
  scaleX: [1, 1, 0.04, 0],
  transition: { duration: 0.42, times: [0, 0.5, 0.82, 1] },
};
const LINE_HIDDEN: TargetAndTransition = { opacity: 0, transition: { duration: 0 } };

/** Line widths of the essay, drawn as dim bars (a blank entry is a paragraph break). */
const DOC_LINES = ["94%", "100%", "86%", "97%", "58%", "", "91%", "100%", "79%", "96%"];

export interface HowScreenProps {
  readonly chip: { readonly text: string; readonly isLive: boolean } | null;
  readonly isWarning: boolean;
  readonly isOff: boolean;
  readonly countdown: string;
  readonly led: PcState;
  readonly isReduced: boolean;
  readonly onKeep: () => void;
  readonly onShutNow: () => void;
}

export function HowScreen({ chip, isWarning, isOff, countdown, led, isReduced, onKeep, onShutNow }: HowScreenProps) {
  const picture = isOff ? (isReduced ? FADE_OFF : TUBE_OFF) : TUBE_ON;
  return (
    <div className="rounded-card border border-rule-strong bg-night-1 p-2 sm:p-3">
      <div className="relative aspect-[4/5] overflow-hidden rounded-chip bg-black sm:aspect-[16/10]">
        <motion.div className="absolute inset-0 origin-center" initial={false} animate={picture} aria-hidden={isOff || undefined}>
          <Desktop chip={chip} />
        </motion.div>
        <motion.div
          aria-hidden="true"
          className="absolute inset-x-0 top-1/2 -mt-px h-0.5 bg-ink"
          initial={false}
          animate={isOff && !isReduced ? LINE_OFF : LINE_HIDDEN}
        />
        <AnimatePresence>
          {isOff ? (
            <motion.p
              key="off"
              className="absolute inset-0 grid place-items-center font-mono text-label uppercase tracking-[0.14em] text-ink-3"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { delay: isReduced ? 0 : 0.45, duration: 0.4 } }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
            >
              {HOW_SCREEN_OFF}
            </motion.p>
          ) : null}
        </AnimatePresence>
        <AnimatePresence>
          {isWarning ? <WarningCard key="warning" countdown={countdown} isReduced={isReduced} onKeep={onKeep} onShutNow={onShutNow} /> : null}
        </AnimatePresence>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1 pt-3">
        <span className="label-mono">{HOW_MACHINE_LABEL}</span>
        <span className="flex items-center gap-2.5">
          <span className="label-mono">{PC_STATE_LABEL[led]}</span>
          <PcGlyph state={led} size="md" />
        </span>
      </div>
    </div>
  );
}

function Desktop({ chip }: { readonly chip: HowScreenProps["chip"] }) {
  return (
    <div className="absolute inset-0 bg-night-0">
      <div aria-hidden="true" className="dot-grid absolute inset-0" />
      <div className="absolute inset-x-[5%] top-[14%] h-[50%] overflow-hidden rounded-chip border border-rule-strong bg-night-1 sm:inset-x-auto sm:left-[6%] sm:top-[9%] sm:h-[72%] sm:w-[60%]">
        <div className="flex h-7 items-center gap-1.5 border-b border-rule bg-night-2 px-3">
          {[0, 1, 2].map((i) => (
            <span key={i} aria-hidden="true" className="h-1.5 w-1.5 rounded-full border border-rule-strong" />
          ))}
          <span className="ml-2 truncate font-mono text-[0.6875rem] text-ink-2">{HOW_WINDOW_TITLE}</span>
        </div>
        <div aria-hidden="true" className="space-y-2.5 p-4 sm:p-5">
          {DOC_LINES.map((width, i) => (width ? <div key={i} className="h-1 rounded-full bg-dot-dim" style={{ width }} /> : <div key={i} className="h-2" />))}
          <div className="flex items-center gap-1">
            <div className="h-1 w-[34%] rounded-full bg-dot-dim" />
            {/* The caret still blinks: the essay is open and nobody is typing. */}
            <span className="h-3 w-px animate-blink bg-ink-2" />
          </div>
        </div>
      </div>
      <ScreenChip chip={chip} />
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 flex h-8 items-center justify-between border-t border-rule bg-night-0/90 px-3">
        <span className="grid grid-cols-2 gap-0.5">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="h-1 w-1 bg-dot-dim" />
          ))}
        </span>
        <span className="font-mono text-[0.6875rem] text-ink-3 tabular">22:00</span>
      </div>
    </div>
  );
}

function ScreenChip({ chip }: { readonly chip: HowScreenProps["chip"] }) {
  const tone = chip?.isLive ? "border-oled-line bg-oled-soft text-oled" : "border-rule-strong bg-night-1 text-ink";
  // aria-hidden: the readings and the narration already say the same thing in words.
  return (
    <div aria-hidden="true" className="absolute right-3 top-3 sm:right-4 sm:top-4">
      <AnimatePresence mode="wait" initial={false}>
        {chip ? (
          <motion.p
            key={chip.text}
            className={`flex items-center gap-2 rounded-chip border px-2.5 py-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.1em] ${tone}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE_RELAY }}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${chip.isLive ? "animate-breathe bg-oled" : "border border-ink-3"}`} />
            {chip.text}
          </motion.p>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

interface WarningCardProps {
  readonly countdown: string;
  readonly isReduced: boolean;
  readonly onKeep: () => void;
  readonly onShutNow: () => void;
}

function WarningCard({ countdown, isReduced, onKeep, onShutNow }: WarningCardProps) {
  const titleId = useId();
  const bodyId = useId();
  const offset = isReduced ? 0 : 16;
  return (
    <motion.div
      role="group"
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      className="absolute inset-x-3 bottom-11 rounded-card border border-rule-strong bg-night-1 p-4 sm:inset-x-auto sm:bottom-12 sm:right-4 sm:w-[21rem] sm:p-5"
      initial={{ opacity: 0, y: offset }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: offset / 2 }}
      transition={{ duration: 0.35, ease: EASE_RELAY }}
    >
      <p id={titleId} className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-[0.9375rem] font-medium text-ink">{HOW_WARNING.lead}</span>
        <span className="font-dot dot-square text-[2.5rem] font-extrabold leading-none tabular text-oled glow-text">{countdown}</span>
      </p>
      <p id={bodyId} className="mt-2 text-[0.8125rem] leading-relaxed text-ink-2">
        {HOW_WARNING.body}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {/* Keeping the PC on is the user's choice, not an action on the school: ghost, not red. */}
        <button type="button" className={buttonClass("ghost", "sm")} onClick={onKeep}>
          {HOW_WARNING.keep}
        </button>
        <button type="button" className={buttonClass("action", "sm")} onClick={onShutNow}>
          {HOW_WARNING.shutdown}
        </button>
      </div>
    </motion.div>
  );
}
