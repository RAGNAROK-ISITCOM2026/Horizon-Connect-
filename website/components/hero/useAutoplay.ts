"use client";
// « Regarder le labo B s'éteindre »: scrolls the page through the story by itself (16 s for the whole story,
// linear with a soft landing), and hands control back on the visitor's first wheel, touch or key.
// With reduced motion there is no autoplay: the button jumps to the last vignette of the flat story.
import { useCallback, useEffect, useRef, type RefObject } from "react";
import { animate } from "motion/react";
import { autoplayEase, storyScrollRange } from "@/components/hero/storyMath";
import { STEP_COUNT, vignetteId } from "@/components/hero/storyCopy";

const FULL_STORY_S = 16;
const MIN_S = 2.5;
const STOP_EVENTS = ["wheel", "touchstart", "keydown"] as const;

interface Playback {
  readonly stop: () => void;
}

export function useAutoplay(sectionRef: RefObject<HTMLElement | null>, isReduced: boolean): () => void {
  const playback = useRef<Playback | null>(null);

  const stop = useCallback(() => {
    const current = playback.current;
    playback.current = null;
    current?.stop();
  }, []);

  useEffect(() => stop, [stop]);

  return useCallback(() => {
    if (isReduced) {
      document.getElementById(vignetteId(STEP_COUNT - 1))?.scrollIntoView({ block: "start" });
      return;
    }
    const section = sectionRef.current;
    if (!section) return;
    stop();
    const { top, range } = storyScrollRange(section);
    const from = window.scrollY;
    const to = top + range;
    if (to - from < 4) return;
    // Starting mid-story plays only what is left, at the same pace.
    const duration = Math.max(MIN_S, (FULL_STORY_S * Math.min(to - from, range)) / range);
    const controls = animate(from, to, {
      duration,
      ease: autoplayEase(duration),
      // "instant" overrides the global smooth scroll-behavior, which would fight every frame.
      onUpdate: (y) => window.scrollTo({ top: y, behavior: "instant" }),
      onComplete: stop,
    });
    const onInput = (): void => stop();
    playback.current = {
      stop: () => {
        controls.stop();
        STOP_EVENTS.forEach((type) => window.removeEventListener(type, onInput));
      },
    };
    // Registered after the click, so the key or tap that started playback does not stop it.
    STOP_EVENTS.forEach((type) => window.addEventListener(type, onInput, { passive: true }));
  }, [isReduced, sectionRef, stop]);
}
