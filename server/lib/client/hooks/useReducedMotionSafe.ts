"use client";
// COPY of website/lib/hooks/useReducedMotionSafe.ts (owner: website) — change it there first.
// Whether the visitor asked for reduced motion, hydration-safe: the server snapshot is false, React hydrates
// with that same value, then re-renders at once with the real preference (and again if it changes later).
// motion's useReducedMotion() is NOT used here: it reads matchMedia during the first client render, so a
// reduced-motion visitor hydrated a different tree than the server sent (StoryFlat vs StoryPinned, Reveal
// without its initial style), which React reports as a hydration mismatch and does not repair.
import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

const getSnapshot = (): boolean => window.matchMedia(QUERY).matches;
const getServerSnapshot = (): boolean => false;

export function useReducedMotionSafe(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
