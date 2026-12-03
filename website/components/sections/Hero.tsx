"use client";
// Hero + opening story (spec « HÉROS + HISTOIRE »). Owns the page's only <h1> (id "histoire-titre").
// The story itself always starts at 22:00; only the headline's second sentence follows the shared demo, and
// only once the visitor has changed something (before that it is the fixed 22:00 line, so the server render
// and the first client render agree).
// Reduced motion swaps the pinned, scroll-driven story for a flat list of still vignettes with the same words.
import { useDemo } from "@/lib/demo/useDemo";
import { allPcs, countOn, hasChangedSchool } from "@/lib/demo/rooms";
import { headlineCount } from "@/lib/copy";
import { useReducedMotionSafe } from "@/lib/hooks/useReducedMotionSafe";
import { HERO } from "@/components/hero/storyCopy";
import { StoryPinned } from "@/components/hero/StoryPinned";
import { StoryFlat } from "@/components/hero/StoryFlat";

export function Hero() {
  const isReduced = useReducedMotionSafe();
  const { rooms } = useDemo();
  const hasChanged = hasChangedSchool(rooms);
  const headlineLit = hasChanged ? headlineCount(countOn(allPcs(rooms))) : HERO.headlineLit;

  return isReduced ? (
    <StoryFlat headlineLit={headlineLit} hasReplayNote={hasChanged} />
  ) : (
    <StoryPinned headlineLit={headlineLit} hasReplayNote={hasChanged} />
  );
}
