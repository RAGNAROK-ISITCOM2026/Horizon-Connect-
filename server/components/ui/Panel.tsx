// A dashboard panel: one night-1 card with corner marks, a mono index ("03"), an h2 and an optional aside
// (legend, status). Each panel is a <section> labelled by its h2, so screen readers can jump between them.
// Server-safe.
import type { ReactNode } from "react";
import { CornerMarks } from "@/components/ui/Technical";

export interface PanelProps {
  readonly id: string;
  /** "01" … "08": the panel's index on the drawing, like the website's section labels. */
  readonly index: string;
  readonly title: string;
  /** A short line under the title (what the panel shows, in plain French). */
  readonly note?: ReactNode;
  readonly aside?: ReactNode;
  readonly children: ReactNode;
  readonly className?: string;
}

export function Panel({ id, index, title, note, aside, children, className = "" }: PanelProps) {
  const titleId = `${id}-titre`;
  return (
    <section id={id} aria-labelledby={titleId} className={`relative flex min-w-0 flex-col rounded-panel border border-rule bg-night-1/90 p-5 xl:p-6 ${className}`}>
      <CornerMarks className="text-rule-strong" />
      <header className="mb-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <p className="label-mono" aria-hidden="true">{index}</p>
          <h2 id={titleId} className="mt-1 text-h3 font-medium text-ink">{title}</h2>
          {note ? <p className="mt-0.5 text-[0.8125rem] leading-snug text-ink-3">{note}</p> : null}
        </div>
        {aside ? <div className="shrink-0">{aside}</div> : null}
      </header>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </section>
  );
}

export type LedTone = "on" | "mid" | "off" | "ink";

const LED_TONES: Record<LedTone, string> = {
  on: "bg-oled shadow-[0_0_8px_rgb(143_216_255/0.75)]",
  mid: "bg-oled-mid",
  off: "border border-rule-strong",
  ink: "bg-ink shadow-[0_0_8px_rgb(242_240_235/0.45)]",
};

export interface LedProps {
  readonly tone: LedTone;
  readonly isBlinking?: boolean;
  readonly isBreathing?: boolean;
  /** Diameter in px. */
  readonly size?: number;
  readonly className?: string;
}

/** One round LED. Decorative: its meaning is always also said in text next to it. */
export function Led({ tone, isBlinking = false, isBreathing = false, size = 8, className = "" }: LedProps) {
  const motion = isBlinking ? "animate-led-blink" : isBreathing ? "animate-breathe" : "";
  return <span aria-hidden="true" className={`inline-block shrink-0 rounded-full ${LED_TONES[tone]} ${motion} ${className}`} style={{ width: size, height: size }} />;
}

/** A placeholder while the first snapshot arrives: dim LEDs, no layout shift (same height as the content). */
export function Waiting({ label = "En attente des données…", className = "" }: { readonly label?: string; readonly className?: string }) {
  return (
    <div className={`flex items-center gap-3 text-data text-ink-3 ${className}`}>
      <Led tone="mid" isBlinking />
      <span>{label}</span>
    </div>
  );
}
