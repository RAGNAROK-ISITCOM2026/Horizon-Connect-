"use client";
// The first screen: the clock, the page's only <h1>, the lede and the two calls to action, over the LED school.
// Text arrives with the CSS boot classes (not motion's `initial`), so it is visible even if JS is late or off.
// In the pinned story it fades out on the first scroll; in the reduced-motion version it simply stays.
import { motion, useTransform, type MotionValue } from "motion/react";
import { Clock, DotMatrixText } from "@/components/ui/DotMatrixText";
import { Button, ButtonLink } from "@/components/ui/Button";
import { GlyphStrip } from "@/components/ui/GlyphStrip";
import { HERO } from "@/components/hero/storyCopy";
import { captionOpacity, captionShift } from "@/components/hero/storyMath";

const INTRO_RANGE = [0, 0.07] as const;

export interface HeroIntroProps {
  /** Story progress (pinned) or a constant 0 (reduced motion). */
  readonly progress: MotionValue<number>;
  /** Second sentence of the h1: the 22:00 count, or the live count once the visitor changed the demo. */
  readonly headlineLit: string;
  readonly onPlay: () => void;
  /** id of the hidden sentence explaining that playback stops on scroll. */
  readonly playHintId: string;
  /** The scroll prompt only makes sense over the pinned story. */
  readonly hasPrompt: boolean;
  /** Called when keyboard focus lands in the intro after it faded out, so the story can scroll back to it. */
  readonly onFocusHidden?: () => void;
}

export function HeroIntro({ progress, headlineLit, onPlay, playHintId, hasPrompt, onFocusHidden }: HeroIntroProps) {
  const opacity = useTransform(progress, (p) => captionOpacity(INTRO_RANGE, p));
  const y = useTransform(progress, (p) => captionShift(INTRO_RANGE, p));
  const pointerEvents = useTransform(opacity, (o) => (o > 0.5 ? "auto" : "none"));
  // The prompt's strip fills over the intro's own scroll range, so it completes as the intro hands over.
  const promptFill = useTransform(progress, [INTRO_RANGE[0], INTRO_RANGE[1]], [0, 1]);

  return (
    <motion.div
      style={{ opacity, y }}
      onFocusCapture={() => {
        if (opacity.get() < 0.5) onFocusHidden?.();
      }}
      className="pointer-events-none absolute inset-0 flex flex-col pb-16 pt-20 lg:pb-8 lg:pt-28"
    >
      <div className="shell flex flex-1 flex-col lg:grid lg:flex-none lg:grid-cols-12 lg:gap-6">
        <div className="lg:col-span-7">
          <div className="boot-sweep [--boot-delay:0ms]">
            <DotMatrixText size="xl" as="p" className="text-ink">
              <Clock time={HERO.clock} />
            </DotMatrixText>
          </div>
          <h1 id="histoire-titre" className="boot-rise mt-3 max-w-[18ch] text-h2 font-medium text-ink [--boot-delay:100ms] lg:mt-6">
            {HERO.headlineStart} <span className="text-oled">{headlineLit}</span>
          </h1>
        </div>
        <motion.div style={{ pointerEvents }} className="mt-auto pt-8 lg:col-span-4 lg:col-start-9 lg:mt-0 lg:self-end lg:pt-0">
          <p className="boot-rise max-w-[34ch] text-lede text-ink-2 [--boot-delay:200ms]">{HERO.lede}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button variant="action" onClick={onPlay} aria-describedby={playHintId} className="boot-rise [--boot-delay:250ms]">
              {HERO.playLabel}
            </Button>
            <ButtonLink href="#tableau-de-bord" variant="ghost" className="boot-rise [--boot-delay:300ms]">
              {HERO.dashboardLabel}
            </ButtonLink>
          </div>
        </motion.div>
      </div>
      <div className="shell mt-6 flex items-end gap-6 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:mt-auto">
        <p className="label-mono boot-rise [--boot-delay:300ms]">{HERO.demoLabel}</p>
        {hasPrompt ? (
          <div className="boot-rise hidden w-[400px] [--boot-delay:300ms] lg:block">
            <GlyphStrip label={HERO.prompt} value={promptFill} />
          </div>
        ) : null}
      </div>
      <p id={playHintId} className="sr-only">
        {HERO.playHint}
      </p>
    </motion.div>
  );
}
