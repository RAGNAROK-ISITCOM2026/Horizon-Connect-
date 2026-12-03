"use client";
// The opening story with reduced motion: no pinning, no scroll-linked camera. The intro is a still frame,
// then the seven steps follow as a plain list of vignettes, each a frozen LED school (and the box's screen)
// at the moment of its caption. Same words as the pinned story (storyCopy.ts).
import { useId, useRef } from "react";
import { useMotionValue } from "motion/react";
import { DotSchool } from "@/components/ui/DotSchool";
import { OledFrame } from "@/components/ui/OledScreen";
import { MonoLabel } from "@/components/ui/SectionShell";
import { drawStoryScreen, storyCameraAt, storyRoomsAt, storySpeech, storyStarsAt } from "@/lib/demo/story";
import { initialRooms } from "@/lib/demo/rooms";
import { CAPTIONS, STEP_COUNT, vignetteId, type StoryCaption } from "@/components/hero/storyCopy";
import { introCamera } from "@/components/hero/storyMath";
import { useAutoplay } from "@/components/hero/useAutoplay";
import { useAspect } from "@/components/hero/useAspect";
import { HeroIntro } from "@/components/hero/HeroIntro";
import { CaptionText } from "@/components/hero/StoryCaption";
import { WindowLabels } from "@/components/hero/WindowLabels";

export interface StoryFlatProps {
  readonly headlineLit: string;
  readonly hasReplayNote: boolean;
}

const pad = (n: number): string => String(n).padStart(2, "0");
const ROOMS_AT_22 = initialRooms();

export function StoryFlat({ headlineLit, hasReplayNote }: StoryFlatProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const [aspect] = useAspect(frameRef);
  // A constant 0: the intro and its callouts render in their first, fully visible state.
  const still = useMotionValue(0);
  const play = useAutoplay(sectionRef, true);
  const playHintId = useId();

  return (
    <section ref={sectionRef} id="histoire" aria-labelledby="histoire-titre" className="relative">
      <div ref={frameRef} className="column-rules relative h-svh min-h-[600px] overflow-hidden">
        <DotSchool rooms={ROOMS_AT_22} camera={aspect > 0 ? introCamera(aspect) : undefined} className="absolute inset-0" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_75%_at_50%_50%,transparent_55%,var(--color-night-0)_100%)]" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-night-0 via-night-0/60 to-transparent lg:h-[38%]" />
        <WindowLabels progress={still} aspect={aspect} />
        <HeroIntro progress={still} headlineLit={headlineLit} onPlay={play} playHintId={playHintId} hasPrompt={false} />
      </div>
      <div className="shell border-t border-rule py-24 lg:py-32">
        <ol className="flex flex-col gap-20 lg:gap-28">
          {CAPTIONS.map((caption, i) => (
            <Vignette key={caption.railLabel} caption={caption} index={i} hasReplayNote={i === 0 && hasReplayNote} />
          ))}
        </ol>
      </div>
    </section>
  );
}

interface VignetteProps {
  readonly caption: StoryCaption;
  readonly index: number;
  readonly hasReplayNote: boolean;
}

function Vignette({ caption, index, hasReplayNote }: VignetteProps) {
  const p = caption.stillAt;
  return (
    <li id={vignetteId(index)} className="grid scroll-mt-24 gap-8 lg:grid-cols-12 lg:gap-6">
      <figure className="flex flex-col gap-4 lg:col-span-7">
        <DotSchool
          rooms={storyRoomsAt(p)}
          camera={storyCameraAt(p)}
          stars={storyStarsAt(p)}
          className="aspect-[112/54] w-full rounded-card border border-rule"
        />
        <figcaption className="flex items-center gap-4">
          <OledFrame
            draw={(o, _now, clock) => {
              drawStoryScreen(o, p, clock);
            }}
            frameClassName="w-44 shrink-0 sm:w-56"
          />
          <MonoLabel as="span">Écran de la boîte</MonoLabel>
          <span className="sr-only">{storySpeech(p)}</span>
        </figcaption>
      </figure>
      <div className="flex flex-col gap-5 lg:col-span-5 lg:self-center">
        <MonoLabel as="span">{`Étape ${pad(index + 1)} / ${pad(STEP_COUNT)}`}</MonoLabel>
        <CaptionText
          caption={caption}
          hasReplayNote={hasReplayNote}
          hasLinks={index === STEP_COUNT - 1}
          leadClassName="lg:text-[length:clamp(2.75rem,4.4vw,4.5rem)]"
        />
      </div>
    </li>
  );
}
