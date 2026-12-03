"use client";
// Scroll progress of the pinned story. The smoothed value lives in a MotionValue (for DOM styles) and in a ref
// (for the canvas getters), so scrolling never re-renders React per frame. Only the few discrete facts the DOM
// needs (current step, knob detents, the press, the spoken screen) are React state, set when they change.
import { useRef, useState, type RefObject } from "react";
import { useMotionValueEvent, useScroll, useSpring, type MotionValue } from "motion/react";
import { P, storyKnobSteps, storySpeech, storyStepAt } from "@/lib/demo/story";
import { SPRING_SCROLL } from "@/lib/motion";

export interface StoryProgress {
  /** Smoothed progress p ∈ [0, 1]. */
  readonly progress: MotionValue<number>;
  /** Same value, read by the DotSchool / OLED getters inside frame callbacks. */
  readonly pRef: RefObject<number>;
  /** -1 during the intro, else 0..6. */
  readonly step: number;
  readonly knobSteps: number;
  /** performance.now() of the scripted press (0 = not pressed yet); each change replays the red ring once. */
  readonly pressedAt: number;
  /** Plain-French mirror of the box screen, empty until the box is on stage. */
  readonly speech: string;
}

interface Discrete {
  readonly step: number;
  readonly knobSteps: number;
  readonly pressedAt: number;
  readonly speech: string;
}

const INITIAL: Discrete = { step: -1, knobSteps: 0, pressedAt: 0, speech: "" };

export function useStoryProgress(sectionRef: RefObject<HTMLElement | null>): StoryProgress {
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start start", "end end"] });
  const progress = useSpring(scrollYProgress, SPRING_SCROLL);
  const pRef = useRef(0);
  const [discrete, setDiscrete] = useState<Discrete>(INITIAL);
  // Several change events can fire before React re-renders; compare against the last value sent, not state.
  const sent = useRef<Discrete>(INITIAL);

  useMotionValueEvent(progress, "change", (v) => {
    const previous = pRef.current;
    pRef.current = v;
    // The press happens once per forward crossing of P.press; scrolling back above it re-arms it.
    const isPressNow = previous < P.press && v >= P.press;
    const next: Discrete = {
      step: storyStepAt(v),
      knobSteps: storyKnobSteps(v),
      pressedAt: isPressNow ? performance.now() : v < P.press ? 0 : sent.current.pressedAt,
      speech: v >= P.boxIn[0] && v < P.boxOut[1] ? storySpeech(v) : "",
    };
    const last = sent.current;
    const isSame = next.step === last.step && next.knobSteps === last.knobSteps
      && next.pressedAt === last.pressedAt && next.speech === last.speech;
    if (isSame) return;
    sent.current = next;
    setDiscrete(next);
  });

  return { progress, pRef, ...discrete };
}
