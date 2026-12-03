// Motion tokens shared by every section (motion/react). CSS twins live in app/globals.css (--ease-*).
import { steps } from "motion/react";
import type { EasingFunction, Transition } from "motion/react";

/** UI, hovers, openings. */
export const EASE_RELAY = [0.2, 0, 0, 1] as const;
/** Scroll reveals. */
export const EASE_GLIDE = [0.16, 1, 0.3, 1] as const;
/** LEDs and monitors switching off: three hard steps, like a filament. */
export const EASE_FILAMENT: EasingFunction = steps(3, "end");
/** Doto headings revealed column by column, like a matrix lighting up. */
export const EASE_SWEEP: EasingFunction = steps(12, "end");

export const DURATION = {
  hover: 0.16,
  press: 0.09,
  reveal: 0.6,
  sweep: 0.48,
  ledOff: 0.24,
  stagger: 0.08,
} as const;

/** The knob: one detent = 18°, sprung. */
export const SPRING_KNOB: Transition = { type: "spring", stiffness: 320, damping: 26 };
/** Smooths scroll progress before it drives a camera, so a mouse wheel does not jerk it. */
export const SPRING_SCROLL = { stiffness: 120, damping: 30, mass: 0.4 } as const;

/** Default whileInView options for reveals: once, when 15% visible (40% left tall blocks blank on fast scrolls). */
export const VIEWPORT_ONCE = { once: true, amount: 0.15 } as const;
