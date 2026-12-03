"use client";
// Glyph strip: a row of 2×10px capsules across the container (CSS only, no node per capsule), with a mono
// label on the left. A cyan segment fills from left to right: scroll-linked by default, or driven by `value`.
// The fill is a clip-path on an overlay (not scaleX, which would squash the capsules; no layout change).
// Hover runs a light sweep.
import { useEffect, useRef, type RefObject } from "react";
import { motion, useMotionValue, useScroll, useSpring, useTransform, type MotionValue } from "motion/react";

export interface GlyphStripProps {
  /** Mono label, e.g. "03 — TABLEAU DE BORD". Omit for a bare divider. */
  readonly label?: string;
  /** 0..1 fill (number or MotionValue). When omitted, fills as the strip crosses the viewport. */
  readonly value?: number | MotionValue<number>;
  /** Scroll target for the default fill (e.g. the whole section); defaults to the strip itself. */
  readonly targetRef?: RefObject<HTMLElement | null>;
  /** "off" draws every capsule as an off LED with a single cyan one at the end (footer's standby light). */
  readonly mode?: "fill" | "off";
  readonly className?: string;
}

const CAPSULES = "glyph-capsules h-2.5 w-full";

export function GlyphStrip({ label, value, targetRef, mode = "fill", className = "" }: GlyphStripProps) {
  const ownRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: targetRef ?? ownRef,
    offset: targetRef ? ["start end", "end start"] : ["start 90%", "start 20%"],
  });
  const smooth = useSpring(scrollYProgress, { stiffness: 140, damping: 30, mass: 0.3 });
  const fixed = useMotionValue(typeof value === "number" ? value : 0);
  useEffect(() => {
    if (typeof value === "number") fixed.set(value);
  }, [value, fixed]);
  // Keep the kind of `value` (number, MotionValue or none) stable for the lifetime of a strip.
  const source = typeof value === "number" ? fixed : (value ?? smooth);
  const clipPath = useTransform(source, (v) => `inset(0 ${((1 - Math.min(1, Math.max(0, v))) * 100).toFixed(2)}% 0 0)`);

  return (
    <div ref={ownRef} className={`flex items-center gap-4 ${className}`} aria-hidden={label ? undefined : true}>
      {label ? <span className="label-mono shrink-0">{label}</span> : null}
      <div className="group relative h-2.5 min-w-0 flex-1 overflow-hidden [container-type:inline-size]" aria-hidden="true">
        <div className={`${CAPSULES} text-dot-dim`} />
        {mode === "fill" ? (
          <motion.div className={`${CAPSULES} absolute inset-0 text-oled`} style={{ clipPath }} />
        ) : (
          <div className="absolute right-0 top-0 h-2.5 w-0.5 bg-oled" />
        )}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-10 opacity-0 group-hover:animate-[glyph-sweep_900ms_linear] group-hover:opacity-100">
          <div className={`${CAPSULES} text-ink-2`} />
        </div>
      </div>
    </div>
  );
}
