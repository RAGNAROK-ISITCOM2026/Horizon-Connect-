"use client";
// Row 3: the mascot's five moods. A segmented control (a radio group: arrows move and select, as for native
// radios) drives a large mascot in an OLED bezel, with the mood's name and what it means.
import { useRef, useState, type KeyboardEvent } from "react";
import { motion } from "motion/react";
import { Mascot } from "@/components/ui/Mascot";
import { MOODS } from "@/lib/oled/mascot";
import { SPRING_KNOB } from "@/lib/motion";
import { useReducedMotionSafe } from "@/lib/hooks/useReducedMotionSafe";
import type { Mood } from "@/lib/types";
import { MOOD_LINES, MOODS_COPY } from "@/components/box/copy";

const INSTANT = { duration: 0 } as const;

function MoodPicker({ mood, onPick }: { readonly mood: Mood; readonly onPick: (m: Mood) => void }) {
  const isReduced = useReducedMotionSafe();
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const index = MOODS.findIndex((m) => m.mood === mood);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    const delta = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    const target = e.key === "Home" ? 0 : e.key === "End" ? MOODS.length - 1 : delta ? (index + delta + MOODS.length) % MOODS.length : -1;
    if (target < 0) return;
    e.preventDefault();
    onPick(MOODS[target].mood);
    buttons.current[target]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={MOODS_COPY.groupLabel}
      onKeyDown={onKeyDown}
      className="flex flex-wrap gap-1 rounded-[26px] border border-rule bg-night-1 p-1"
    >
      {MOODS.map((m, i) => {
        const isChecked = m.mood === mood;
        return (
          <button
            key={m.mood}
            ref={(el) => {
              buttons.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={isChecked}
            tabIndex={isChecked ? 0 : -1}
            onClick={() => onPick(m.mood)}
            className={`relative min-h-11 flex-1 basis-[30%] rounded-full px-3 font-mono text-[0.75rem] font-bold uppercase tracking-[0.1em] transition-colors duration-150 ease-relay sm:basis-0 ${isChecked ? "text-night-0" : "text-ink-2 hover:text-ink"}`}
          >
            {isChecked ? (
              <motion.span
                layoutId="mood-indicator"
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-ink"
                transition={isReduced ? INSTANT : SPRING_KNOB}
              />
            ) : null}
            <span className="relative whitespace-nowrap">{m.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function MoodShowcase() {
  const [mood, setMood] = useState<Mood>("awake");
  const current = MOODS.find((m) => m.mood === mood) ?? MOODS[1];

  return (
    <div>
      <div className="mb-10 grid gap-4 lg:grid-cols-12 lg:gap-6">
        <h3 className="text-h3 font-medium text-ink lg:col-span-5">{MOODS_COPY.title}</h3>
        <p className="max-w-[62ch] text-ink-2 lg:col-span-6 lg:col-start-7">{MOODS_COPY.lede}</p>
      </div>
      <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-6">
        <div className="relative flex justify-center lg:col-span-5">
          <div className="oled-glow rounded-oled border border-rule bg-oled-black p-4 sm:p-6">
            <Mascot mood={mood} hasScreen label={`La mascotte, ${current.label.toLowerCase()}.`} className="w-48 sm:w-64" />
          </div>
        </div>
        <div className="lg:col-span-6 lg:col-start-7">
          <MoodPicker mood={mood} onPick={setMood} />
          <div aria-live="polite" className="mt-8 border-t border-rule pt-6">
            <p className="label-mono">{`HUMEUR ${String(MOODS.indexOf(current) + 1).padStart(2, "0")} / 05`}</p>
            <p className="mt-3 text-h2 font-medium text-ink">{current.label}</p>
            <p className="mt-3 max-w-[40ch] text-lede text-ink-2">{MOOD_LINES[mood]}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
