"use client";
// Scroll reveal, once: "rise" (opacity + 12px), "sweep" (Doto headings lit column by column, steps(12)),
// "fade". With reduced motion everything is simply shown (no offset, no clip, no delay).
// Not for the hero: hero text animates with the CSS boot classes so it stays visible without JS.
import type { ReactNode } from "react";
import { motion } from "motion/react";
import { DURATION, EASE_GLIDE, EASE_SWEEP, VIEWPORT_ONCE } from "@/lib/motion";
import { useReducedMotionSafe } from "@/lib/hooks/useReducedMotionSafe";

export type RevealVariant = "rise" | "sweep" | "fade";

const HIDDEN = {
  rise: { opacity: 0, y: 12 },
  sweep: { clipPath: "inset(0 100% 0 0)" },
  fade: { opacity: 0 },
} as const;
const SHOWN = {
  rise: { opacity: 1, y: 0 },
  sweep: { clipPath: "inset(0 0% 0 0)" },
  fade: { opacity: 1 },
} as const;

export interface RevealProps {
  readonly children: ReactNode;
  readonly variant?: RevealVariant;
  /** Seconds. For a list, pass index × DURATION.stagger (0.08). */
  readonly delay?: number;
  readonly as?: "div" | "li" | "p" | "span" | "figure";
  readonly className?: string;
}

export function Reveal({ children, variant = "rise", delay = 0, as = "div", className = "" }: RevealProps) {
  const isReduced = useReducedMotionSafe();
  // Only className, children and motion props are passed, which every element accepts alike.
  const Tag = motion[as] as typeof motion.div;
  // Distinct keys: the page hydrates with motion allowed, so a reduced-motion visitor switches branches right
  // after hydration. Remounting drops the hidden initial style; reusing the element would keep it invisible.
  if (isReduced) return <Tag key="still" className={className}>{children}</Tag>;
  const transition = variant === "sweep"
    ? { duration: DURATION.sweep, ease: EASE_SWEEP, delay }
    : { duration: DURATION.reveal, ease: EASE_GLIDE, delay };
  return (
    <Tag key="reveal" className={className} initial={HIDDEN[variant]} whileInView={SHOWN[variant]} viewport={VIEWPORT_ONCE} transition={transition}>
      {children}
    </Tag>
  );
}
