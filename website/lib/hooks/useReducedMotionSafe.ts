"use client";
// motion's useReducedMotion() returns null before it knows; treat "unknown" as "motion allowed" only after
// mount, so the server render and the first client render agree (both false).
import { useReducedMotion } from "motion/react";

export function useReducedMotionSafe(): boolean {
  return useReducedMotion() === true;
}
