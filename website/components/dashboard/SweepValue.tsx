"use client";
// A changing number that switches like a LED filament: the old value goes out in three hard steps, then the
// new one lights up column by column in three steps (spec §4: "changing numbers sweep in 3 steps").
// The first render is plain (AnimatePresence initial={false}), so the server HTML and hydration agree and
// nothing flickers on load. With reduced motion the value simply changes.
import { AnimatePresence, motion } from "motion/react";
import { DURATION, EASE_FILAMENT } from "@/lib/motion";
import { useReducedMotionSafe } from "@/lib/hooks/useReducedMotionSafe";

export interface SweepValueProps {
  readonly value: string;
  readonly className?: string;
}

const TRANSITION = { duration: DURATION.ledOff, ease: EASE_FILAMENT };

export function SweepValue({ value, className = "" }: SweepValueProps) {
  const isReduced = useReducedMotionSafe();
  if (isReduced) return <span className={className}>{value}</span>;
  return (
    <AnimatePresence initial={false} mode="wait">
      <motion.span
        key={value}
        className={`inline-block ${className}`}
        initial={{ clipPath: "inset(0 100% 0 0)" }}
        animate={{ clipPath: "inset(0 0% 0 0)" }}
        exit={{ opacity: 0 }}
        transition={TRANSITION}
      >
        {value}
      </motion.span>
    </AnimatePresence>
  );
}
