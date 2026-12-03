"use client";
// One story caption. `CaptionText` is the words (shared with the reduced-motion vignettes); `PinnedCaption`
// places them over the stage and fades them with scroll (opacity + translateY only, from a MotionValue, so
// scrolling never re-renders React). On phones every caption is a bottom sheet; from 1024 px it sits on the
// stage's 12-column grid according to its layout.
import { motion, useTransform, type MotionValue } from "motion/react";
import { Approx, DotMatrixText } from "@/components/ui/DotMatrixText";
import { ButtonLink } from "@/components/ui/Button";
import { FINAL_LINKS, HERO, type CaptionLayout, type StoryCaption } from "@/components/hero/storyCopy";
import { captionOpacity, captionShift } from "@/components/hero/storyMath";

interface LayoutClasses {
  readonly box: string;
  readonly lead: string;
  readonly aside: string;
  /** Desktop size of the Doto line: the wide layouts keep the full display-l, the column ones are smaller. */
  readonly size: string;
}

const COLUMN_SIZE = "lg:text-[length:clamp(2.75rem,4.4vw,4.75rem)]";

const LAYOUTS: Record<CaptionLayout, LayoutClasses> = {
  center: { box: "lg:col-span-8 lg:col-start-3 lg:self-start lg:mt-[4vh] lg:items-center lg:text-center", lead: "", aside: "", size: "" },
  low: { box: "lg:col-span-7 lg:self-end", lead: "", aside: "", size: COLUMN_SIZE },
  side: { box: "lg:col-span-6 lg:self-center", lead: "", aside: "", size: COLUMN_SIZE },
  night: { box: "lg:col-span-8 lg:col-start-3 lg:self-end lg:items-center lg:text-center", lead: "", aside: "", size: "" },
  top: {
    box: "lg:col-span-12 lg:self-start lg:grid lg:grid-cols-12 lg:gap-6",
    lead: "lg:col-span-7",
    aside: "lg:col-span-4 lg:col-start-9 lg:self-end",
    size: COLUMN_SIZE,
  },
};

export interface CaptionTextProps {
  readonly caption: StoryCaption;
  /** Show the « the story starts over » note (caption 1, once the visitor changed the demo). */
  readonly hasReplayNote?: boolean;
  /** The last caption carries the two links. */
  readonly hasLinks?: boolean;
  /** Extra classes for the Doto line (pinned captions shrink it on phones and in columns). */
  readonly leadClassName?: string;
  readonly asideClassName?: string;
}

export function CaptionText({ caption, hasReplayNote = false, hasLinks = false, leadClassName = "", asideClassName = "" }: CaptionTextProps) {
  const hasAside = Boolean(caption.body) || hasReplayNote || hasLinks;
  return (
    <>
      <DotMatrixText size="l" as="p" className={`text-ink ${leadClassName}`}>
        {caption.lead}
        {caption.lit ? (
          <>
            {" "}
            <span className="text-oled glow-text">
              {caption.isEstimate ? <Approx /> : null}
              {caption.lit}
            </span>
          </>
        ) : null}
      </DotMatrixText>
      {hasAside ? (
        <div className={`flex flex-col gap-4 ${asideClassName}`}>
          {caption.body ? <p className="max-w-[40ch] text-lede text-ink-2 max-lg:text-[0.9375rem] max-lg:leading-normal">{caption.body}</p> : null}
          {hasReplayNote ? <p className="max-w-[44ch] font-mono text-data text-ink-2">{HERO.replayNote}</p> : null}
          {hasLinks ? (
            <div className="flex flex-wrap gap-3">
              <ButtonLink href={FINAL_LINKS.action.href} variant="action" size="sm" className="lg:min-h-12 lg:px-5 lg:text-[0.8125rem]">
                {FINAL_LINKS.action.label}
              </ButtonLink>
              <ButtonLink href={FINAL_LINKS.ghost.href} variant="ghost" size="sm" className="lg:min-h-12 lg:px-5 lg:text-[0.8125rem]">
                {FINAL_LINKS.ghost.label}
              </ButtonLink>
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

export interface PinnedCaptionProps {
  readonly caption: StoryCaption;
  readonly index: number;
  readonly progress: MotionValue<number>;
  readonly hasReplayNote: boolean;
  /** Called when keyboard focus lands inside a caption that is not on screen, so the story can scroll to it. */
  readonly onFocusHidden: (index: number) => void;
}

export function PinnedCaption({ caption, index, progress, hasReplayNote, onFocusHidden }: PinnedCaptionProps) {
  const opacity = useTransform(progress, (p) => captionOpacity(caption.range, p));
  const y = useTransform(progress, (p) => captionShift(caption.range, p));
  // Only a caption that is actually readable takes pointer input (its links), never a faded one.
  const pointerEvents = useTransform(opacity, (o) => (o > 0.5 ? "auto" : "none"));
  const layout = LAYOUTS[caption.layout];
  const isLast = caption.layout === "top";

  const handleFocus = () => {
    if (opacity.get() < 0.5) onFocusHidden(index);
  };

  return (
    <motion.div
      style={{ opacity, y }}
      onFocusCapture={handleFocus}
      className={
        "pointer-events-none absolute inset-x-0 bottom-11 border-t border-rule bg-night-0/92 backdrop-blur-sm will-change-[opacity,transform] " +
        "lg:inset-0 lg:border-0 lg:bg-transparent lg:backdrop-blur-none"
      }
    >
      <div className="shell grid h-full py-5 lg:grid-cols-12 lg:gap-6 lg:pb-24 lg:pt-28">
        <motion.div style={{ pointerEvents }} className={`flex flex-col gap-3 lg:gap-6 ${layout.box}`}>
          <CaptionText
            caption={caption}
            hasReplayNote={hasReplayNote}
            hasLinks={isLast}
            leadClassName={`max-lg:text-[2rem] ${layout.size} ${layout.lead}`}
            asideClassName={layout.aside}
          />
        </motion.div>
      </div>
    </motion.div>
  );
}
