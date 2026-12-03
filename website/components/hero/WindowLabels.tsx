"use client";
// "See inside" callouts on the lit windows during the intro: a 3px dot on the window's sill, a 1px hairline
// down, a mono label. Positions follow the intro camera (storyMath.introCamera) for the stage's measured aspect,
// so they sit on the LED windows at any size. Labels hang below the windows: above them is the headline's zone.
// Phones show only Labo B, the room the story is about.
import { motion, useTransform, type MotionValue } from "motion/react";
import { ROOM_GEOM } from "@/lib/school/geometry";
import { smooth } from "@/lib/demo/story";
import { introCamera, worldToStage } from "@/components/hero/storyMath";
import { WINDOW_LABELS } from "@/components/hero/storyCopy";

export interface WindowLabelsProps {
  readonly progress: MotionValue<number>;
  /** Stage width / height; 0 until measured (nothing is drawn before that). */
  readonly aspect: number;
}

/** Splits "LABO B · 4" into the room and its count of PCs on (the count is live, so cyan). */
function splitLabel(text: string): readonly [string, string] {
  const at = text.lastIndexOf(" ");
  return [text.slice(0, at + 1), text.slice(at + 1)];
}

export function WindowLabels({ progress, aspect }: WindowLabelsProps) {
  // Gone before the camera starts to move, so a label never drifts off its window.
  const opacity = useTransform(progress, (p) => 1 - smooth(0, 0.035, p));
  if (aspect <= 0) return null;
  const camera = introCamera(aspect);

  return (
    <motion.div style={{ opacity }} aria-hidden="true" className="pointer-events-none absolute inset-0">
      {WINDOW_LABELS.map(({ room, text, isPhone }) => {
        const g = ROOM_GEOM[room];
        const at = worldToStage(g.x + 12, g.y + g.h, camera, aspect);
        const [name, count] = splitLabel(text);
        return (
          <div
            key={room}
            className={`boot-rise absolute -translate-x-[1.5px] -translate-y-[1.5px] flex-col items-start [--boot-delay:400ms] ${isPhone ? "flex" : "hidden md:flex"}`}
            style={{ left: `${at.left}%`, top: `${at.top}%` }}
          >
            <span className="block size-[3px] rounded-full bg-ink-2" />
            <span className="ml-px block h-4 w-px bg-ink-3 lg:h-5" />
            <span className="mt-1 whitespace-nowrap font-mono text-[11px] uppercase leading-none tracking-[0.12em] text-ink-2">
              {name}
              <span className="text-oled">{count}</span>
            </span>
          </div>
        );
      })}
    </motion.div>
  );
}
