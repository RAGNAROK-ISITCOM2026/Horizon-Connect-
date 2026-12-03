"use client";
// « Ce qu'il ne lit jamais »: four switches that are off and locked for good. They are real switches
// (role="switch", aria-checked="false", aria-disabled="true") so the refusal can be felt: pressing one shakes
// it (280ms, none with reduced motion) and says why in a polite live region. Nothing here can turn on.
import { useState } from "react";
import { NNBSP } from "@/lib/copy";
import { PixelIcon } from "@/components/ui/Technical";
import { useReducedMotionSafe } from "@/lib/hooks/useReducedMotionSafe";

const NEVER_READ = [
  "Fichiers et documents",
  "Ce qui est tapé",
  "Écrans et sites visités",
  "Noms des personnes qui utilisent le PC",
] as const;

const NEVER = "jamais";
const LOCKED_MESSAGE = "Verrouillé. Ça ne quitte jamais le PC.";

export interface LockedSwitchesProps {
  /** id of the note that explains the lock (« Rien de tout ça ne quitte le PC… »), read as each switch's description. */
  readonly noteId: string;
}

export function LockedSwitches({ noteId }: LockedSwitchesProps) {
  const isReduced = useReducedMotionSafe();
  // `count` restarts the shake on every press (it keys the animated element).
  const [pressed, setPressed] = useState<{ readonly index: number; readonly count: number } | null>(null);

  const press = (index: number) => setPressed((prev) => ({ index, count: (prev?.count ?? 0) + 1 }));

  return (
    <div>
      <ul className="border-t border-rule">
        {NEVER_READ.map((item, i) => (
          <li key={item} className="flex items-center gap-4 border-b border-rule py-4">
            {/* Struck through by a row of dim dots, on every line the label wraps to. */}
            <span className="min-w-0 flex-1 text-ink-3 line-through decoration-dot-dim decoration-dotted decoration-[3px]">{item}</span>
            <span className="label-mono shrink-0">{NEVER}</span>
            <LockedSwitch
              label={item}
              noteId={noteId}
              shakeKey={pressed?.index === i ? pressed.count : 0}
              isShaking={pressed?.index === i && !isReduced}
              onPress={() => press(i)}
            />
          </li>
        ))}
      </ul>
      <p aria-live="polite" className="mt-5 min-h-6 font-mono text-data text-ink-2">
        {pressed ? (
          <span key={pressed.count} className="flex items-center gap-2.5">
            <PixelIcon name="lock" size={12} className="text-ink-3" />
            {/* The item name is for screen readers: it changes per switch, so each press is announced. */}
            <span className="sr-only">{`${NEVER_READ[pressed.index]}${NNBSP}: `}</span>
            {LOCKED_MESSAGE}
          </span>
        ) : null}
      </p>
    </div>
  );
}

interface LockedSwitchProps {
  readonly label: string;
  readonly noteId: string;
  readonly shakeKey: number;
  readonly isShaking: boolean;
  readonly onPress: () => void;
}

function LockedSwitch({ label, noteId, shakeKey, isShaking, onPress }: LockedSwitchProps) {
  return (
    // 44×56 hit area around a 28×48 track (touch target), the track itself is what shakes.
    <button
      type="button"
      role="switch"
      aria-checked="false"
      aria-disabled="true"
      aria-label={label}
      aria-describedby={noteId}
      onClick={onPress}
      className="-my-2 grid h-11 w-14 shrink-0 place-items-center rounded-full"
    >
      <span
        key={shakeKey}
        aria-hidden="true"
        className={`relative block h-7 w-12 rounded-full border border-rule-strong bg-night-2 ${isShaking ? "animate-[shake_280ms_ease-out]" : ""}`}
      >
        <span className="absolute left-1 top-1/2 grid h-5 w-5 -translate-y-1/2 place-items-center rounded-full bg-ink-3 text-night-0">
          <PixelIcon name="lock" size={9} />
        </span>
      </span>
    </button>
  );
}
