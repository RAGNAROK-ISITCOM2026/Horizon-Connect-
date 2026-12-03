"use client";
// The pinned opening story: a 420vh section (340vh under 720px) whose sticky 100svh stage plays the evening
// as you scroll. Layers, back to front: the LED school (canvas, driven by live getters over the smoothed
// progress ref), the vignette and scrims, the intro, the window callouts, the scripted box, the captions and
// the rail. Scrolling re-renders React only when a discrete fact changes (step, knob, press, spoken screen).
import { useCallback, useId, useRef } from "react";
import { DotSchool } from "@/components/ui/DotSchool";
import { storyRoomsAt, storyStarsAt } from "@/lib/demo/story";
import { CAPTIONS } from "@/components/hero/storyCopy";
import { heroCameraAt, schoolOpacityAt, scrollToProgress } from "@/components/hero/storyMath";
import { useStoryProgress } from "@/components/hero/useStoryProgress";
import { useAutoplay } from "@/components/hero/useAutoplay";
import { useAspect } from "@/components/hero/useAspect";
import { HeroIntro } from "@/components/hero/HeroIntro";
import { WindowLabels } from "@/components/hero/WindowLabels";
import { StoryBox } from "@/components/hero/StoryBox";
import { PinnedCaption } from "@/components/hero/StoryCaption";
import { StoryRail } from "@/components/hero/StoryRail";

export interface StoryPinnedProps {
  readonly headlineLit: string;
  readonly hasReplayNote: boolean;
}

const midOf = (range: readonly [number, number]): number => Math.min(0.97, (range[0] + Math.min(1, range[1])) / 2);

export function StoryPinned({ headlineLit, hasReplayNote }: StoryPinnedProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const story = useStoryProgress(sectionRef);
  const [aspect, aspectRef] = useAspect(stageRef);
  const play = useAutoplay(sectionRef, false);
  const playHintId = useId();
  const { pRef } = story;

  const goToStep = useCallback((index: number) => {
    if (sectionRef.current) scrollToProgress(sectionRef.current, midOf(CAPTIONS[index].range), "smooth");
  }, []);
  // Keyboard focus inside a faded caption (its links) jumps the story there, so focus is never invisible.
  const revealStep = useCallback((index: number) => {
    if (sectionRef.current) scrollToProgress(sectionRef.current, midOf(CAPTIONS[index].range), "instant");
  }, []);
  const revealIntro = useCallback(() => {
    if (sectionRef.current) scrollToProgress(sectionRef.current, 0, "instant");
  }, []);

  return (
    <section ref={sectionRef} id="histoire" aria-labelledby="histoire-titre" className="relative h-[340vh] min-[720px]:h-[420vh]">
      <div ref={stageRef} className="column-rules sticky top-0 h-svh overflow-hidden">
        <DotSchool
          boot
          rooms={() => storyRoomsAt(pRef.current)}
          camera={() => heroCameraAt(pRef.current, aspectRef.current)}
          stars={() => storyStarsAt(pRef.current)}
          opacity={() => schoolOpacityAt(pRef.current)}
          className="absolute inset-0"
        />
        <StageShade />
        <WindowLabels progress={story.progress} aspect={aspect} />
        <StoryBox progress={story.progress} pRef={pRef} knobSteps={story.knobSteps} pressedAt={story.pressedAt} />
        <HeroIntro progress={story.progress} headlineLit={headlineLit} onPlay={play} playHintId={playHintId} hasPrompt onFocusHidden={revealIntro} />
        {CAPTIONS.map((caption, i) => (
          <PinnedCaption
            key={caption.railLabel}
            caption={caption}
            index={i}
            progress={story.progress}
            hasReplayNote={i === 0 && hasReplayNote}
            onFocusHidden={revealStep}
          />
        ))}
        <StoryRail step={story.step} onSelect={goToStep} />
        <p className="sr-only" aria-live="polite">
          {story.speech}
        </p>
      </div>
    </section>
  );
}

/** Vignette to night-0 at the edges, plus top and bottom scrims so the nav and captions always read. */
function StageShade() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_75%_at_50%_50%,transparent_55%,var(--color-night-0)_100%)]" />
      <div className="absolute inset-x-0 top-0 h-36 bg-linear-to-b from-night-0/85 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-night-0 via-night-0/60 to-transparent lg:h-[38%] lg:from-night-0/90" />
    </div>
  );
}
