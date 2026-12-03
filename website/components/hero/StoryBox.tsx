"use client";
// The scripted box of the story: slides in from the right (30vw → 0) while the building recedes, turns one
// detent, is pressed (red ring, once), shows the shutdown on its OLED, then leaves. No knob controls: here the
// scroll is the hand. Positioning lives on the outer element and motion's transform on the inner one, so the
// two never overwrite each other.
// On phones the box's own screen is only ~90 px wide, so a large copy of it sits underneath when there is room.
import type { RefObject } from "react";
import { motion, useTransform, type MotionValue } from "motion/react";
import { BoxFront } from "@/components/ui/BoxFront";
import { OledFrame, type OledDraw } from "@/components/ui/OledScreen";
import { drawStoryScreen, P, smooth } from "@/lib/demo/story";
import { boxPresenceAt } from "@/components/hero/storyMath";
import { HERO } from "@/components/hero/storyCopy";

export interface StoryBoxProps {
  readonly progress: MotionValue<number>;
  readonly pRef: RefObject<number>;
  readonly knobSteps: number;
  readonly pressedAt: number;
}

export function StoryBox({ progress, pRef, knobSteps, pressedAt }: StoryBoxProps) {
  const opacity = useTransform(progress, boxPresenceAt);
  const x = useTransform(progress, (p) => `${(30 * (1 - smooth(P.boxIn[0], P.boxIn[1], p))).toFixed(2)}vw`);
  const scale = useTransform(progress, (p) => 1 - 0.08 * smooth(P.boxOut[0], P.boxOut[1], p));
  // Hidden outright when off stage, so the image never catches a stray tap or costs a composite.
  const visibility = useTransform(opacity, (o) => (o > 0.002 ? "visible" : "hidden"));
  const draw: OledDraw = (o, _now, clock) => {
    drawStoryScreen(o, pRef.current, clock);
  };

  return (
    <div
      className={
        "pointer-events-none absolute left-1/2 top-20 w-[78%] max-w-[440px] -translate-x-1/2 " +
        "lg:left-auto lg:right-[6vw] lg:top-1/2 lg:w-[min(42vw,640px)] lg:max-w-none lg:translate-x-0 lg:-translate-y-1/2"
      }
    >
      <motion.div style={{ opacity, x, scale, visibility }} className="will-change-[opacity,transform]">
        <BoxFront draw={draw} knobSteps={knobSteps} pressedAt={pressedAt} alt={HERO.boxAlt} sizes="(min-width: 1024px) 42vw, 78vw" />
        <OledFrame
          draw={draw}
          frameClassName="mx-auto mt-5 hidden w-[92%] [@media(max-width:1023px)_and_(min-height:700px)]:block"
        />
      </motion.div>
    </div>
  );
}
