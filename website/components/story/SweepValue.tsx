"use client";
// A reading that resolves like a LED segment: when its text changes, it is revealed left to right in three
// hard steps (filament easing). The first render is plain, so the value is readable before (or without) JS.
import { useEffect, useRef } from "react";
import { useAnimate } from "motion/react";
import { DURATION, EASE_FILAMENT } from "@/lib/motion";
import { useReducedMotionSafe } from "@/lib/hooks/useReducedMotionSafe";
import type { ReadingTone } from "@/components/story/howMachine";

const TONE_CLASS: Record<ReadingTone, string> = {
  wait: "text-ink-3",
  live: "text-oled",
  plain: "text-ink",
};

export interface SweepValueProps {
  readonly text: string;
  readonly tone: ReadingTone;
}

export function SweepValue({ text, tone }: SweepValueProps) {
  const [scope, animate] = useAnimate<HTMLSpanElement>();
  const isReduced = useReducedMotionSafe();
  const isFirst = useRef(true);

  useEffect(() => {
    // Skip the mount: only a change of value is "resolved" on screen.
    if (isFirst.current) {
      isFirst.current = false;
      return;
    }
    if (isReduced || !scope.current) return;
    animate(scope.current, { clipPath: ["inset(0 100% 0 0)", "inset(0 0% 0 0)"] }, { duration: DURATION.ledOff, ease: EASE_FILAMENT });
  }, [text, isReduced, animate, scope]);

  return (
    <span ref={scope} className={`inline-block transition-colors duration-300 ${TONE_CLASS[tone]}`}>
      {text}
    </span>
  );
}
