"use client";
// The four steps of « Fonctionnement ». Each step is a real button (aria-current="step") that jumps the
// playback. Desktop: four columns under one horizontal glyph strip. Below lg: stacked (two columns on
// tablets), each step with its own vertical strip on the left, so the cyan fill always sits beside the step
// it belongs to whatever the text wraps to.
import { useId } from "react";
import { GlyphStrip } from "@/components/ui/GlyphStrip";
import { Reveal } from "@/components/ui/Reveal";
import { DURATION } from "@/lib/motion";
import { HOW_STEPS, type HowStepCopy } from "@/components/story/howCopy";
import type { HowStep } from "@/components/story/howMachine";
import { VerticalGlyphStrip } from "@/components/story/VerticalGlyphStrip";

type StepStatus = "past" | "current" | "upcoming";

const NUMBER_TONE: Record<StepStatus, string> = {
  past: "text-ink",
  current: "text-oled glow-text",
  upcoming: "text-ink-3 group-hover:text-ink-2",
};

export interface HowStepsProps {
  readonly current: HowStep;
  /** 0..1 across the four steps (horizontal strip). */
  readonly progress: number;
  /** 0..1 per step (vertical strips). */
  readonly fills: readonly number[];
  readonly onPick: (step: HowStep) => void;
}

export function HowSteps({ current, progress, fills, onPick }: HowStepsProps) {
  return (
    <div>
      <div className="mb-2 hidden lg:block">
        <GlyphStrip value={progress} />
      </div>
      <ol className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-4">
        {HOW_STEPS.map((copy, i) => {
          const step = i as HowStep;
          const status: StepStatus = step === current ? "current" : step < current ? "past" : "upcoming";
          return <StepItem key={copy.title} step={step} copy={copy} status={status} fill={fills[i] ?? 0} onPick={onPick} />;
        })}
      </ol>
    </div>
  );
}

interface StepItemProps {
  readonly step: HowStep;
  readonly copy: HowStepCopy;
  readonly status: StepStatus;
  readonly fill: number;
  readonly onPick: (step: HowStep) => void;
}

function StepItem({ step, copy, status, fill, onPick }: StepItemProps) {
  const bodyId = useId();
  return (
    <Reveal as="li" delay={step * DURATION.stagger} className="relative flex gap-5 border-t border-rule py-6 lg:block lg:py-7">
      <VerticalGlyphStrip value={fill} className="shrink-0 self-stretch lg:hidden" />
      <div className="min-w-0">
        {/* The ::after stretches the button over the whole step, so the card is the click target while the
            accessible name stays short (number + title) and the body is read as its description. */}
        <button
          type="button"
          aria-current={status === "current" ? "step" : undefined}
          aria-describedby={bodyId}
          onClick={() => onPick(step)}
          className={
            "group block text-left after:absolute after:inset-0 after:rounded-chip after:content-[''] " +
            "focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 " +
            "focus-visible:after:outline-ink focus-visible:after:outline-solid"
          }
        >
          <span className={`block font-dot dot-round text-[2.5rem] font-extrabold leading-none tabular transition-colors duration-300 ${NUMBER_TONE[status]}`}>
            {`0${step + 1}`}
          </span>
          <span className="mt-4 block text-h3 font-medium text-ink">{copy.title}</span>
        </button>
        <p id={bodyId} className="mt-2 max-w-[36ch] text-[0.9375rem] leading-relaxed text-ink-2">
          {copy.body}
        </p>
      </div>
    </Reveal>
  );
}
