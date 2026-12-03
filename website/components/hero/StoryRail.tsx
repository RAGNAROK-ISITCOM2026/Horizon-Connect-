// The story rail: seven real buttons, one per caption. Current = cyan (it is the live step), past = ink-3,
// upcoming = dot-dim. Vertical on the right from 1024 px; on phones a horizontal band under the caption sheet,
// within thumb reach. Each hit area is 24 × 24 px (WCAG 2.5.8), so the 6px dots sit 24px apart instead of 14.
import { CAPTIONS, STEP_COUNT } from "@/components/hero/storyCopy";

export interface StoryRailProps {
  /** -1 during the intro, else 0..6. */
  readonly step: number;
  readonly onSelect: (index: number) => void;
}

const pad = (n: number): string => String(n).padStart(2, "0");

function dotClass(index: number, step: number): string {
  if (index === step) return "bg-oled shadow-[0_0_8px_rgb(143_216_255/0.75)]";
  return index < step ? "bg-ink-3" : "bg-dot-dim";
}

export function StoryRail({ step, onSelect }: StoryRailProps) {
  return (
    <div
      className={
        "absolute bottom-0 left-0 right-0 z-10 flex h-11 items-center justify-center gap-3 border-t border-rule bg-night-0/92 backdrop-blur-sm " +
        "lg:bottom-auto lg:left-auto lg:right-[clamp(8px,1.6vw,28px)] lg:top-1/2 lg:h-auto lg:-translate-y-1/2 lg:flex-col lg:gap-2 lg:border-0 lg:bg-transparent lg:backdrop-blur-none"
      }
    >
      <p aria-hidden="true" className="label-mono tabular lg:order-first">
        {`${pad(step + 1)} / ${pad(STEP_COUNT)}`}
      </p>
      <ol aria-label="Étapes de l'histoire" className="flex items-center lg:flex-col">
        {CAPTIONS.map((caption, i) => (
          <li key={caption.railLabel}>
            <button
              type="button"
              aria-label={caption.railLabel}
              aria-current={i === step ? "step" : undefined}
              onClick={() => onSelect(i)}
              className="group grid size-6 place-items-center rounded-full"
            >
              <span
                aria-hidden="true"
                className={`block size-1.5 rounded-full transition-[background-color,transform] duration-200 ease-relay group-hover:scale-150 ${dotClass(i, step)}`}
              />
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
