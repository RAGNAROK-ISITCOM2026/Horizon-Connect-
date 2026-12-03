// A temperature gauge as an arc of LED dots: lit (cyan) up to the value, off beyond; an ink tick marks the
// alert threshold. Over the threshold, an ink LED blinks under the figure — never red (a state, not an
// action). Memoised SVG with primitive props: it re-renders only when its figure changes. Server-safe.
import { memo } from "react";
import { formatTemp } from "@/lib/client/format";

export const GAUGE_MIN_C = 20;
export const GAUGE_MAX_C = 90;
const DOTS = 27;
const SWEEP = 240;
const START = 150; // degrees, clockwise from +x: the arc opens at the bottom
const SIZE = 120;
const C = SIZE / 2;
const R = 48;

const fraction = (tempC: number): number => Math.min(1, Math.max(0, (tempC - GAUGE_MIN_C) / (GAUGE_MAX_C - GAUGE_MIN_C)));

function polar(f: number, radius: number): { x: number; y: number } {
  const a = ((START + f * SWEEP) * Math.PI) / 180;
  return { x: C + radius * Math.cos(a), y: C + radius * Math.sin(a) };
}

export interface ArcGaugeProps {
  readonly label: string;
  /** Shown under the gauge when the full label is too wide. */
  readonly shortLabel?: string;
  readonly tempC: number | null;
  readonly thresholdC: number;
  /** Small line under the label (e.g. the hottest PC's name). */
  readonly detail: string;
}

function ArcGaugeView({ label, shortLabel, tempC, thresholdC, detail }: ArcGaugeProps) {
  const lit = tempC === null ? 0 : Math.round(fraction(tempC) * (DOTS - 1)) + 1;
  const isOver = tempC !== null && tempC >= thresholdC;
  const tickIn = polar(fraction(thresholdC), R - 9);
  const tickOut = polar(fraction(thresholdC), R + 7);
  const spoken = tempC === null ? `${label}${" "}: aucun PC allumé` : `${label}${" "}: ${formatTemp(tempC)} au plus chaud, seuil ${formatTemp(thresholdC)}${isOver ? ", dépassé" : ""}`;
  return (
    <figure className="m-0 flex flex-col items-center" role="img" aria-label={spoken}>
      <div className="relative w-full max-w-[132px]">
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="h-auto w-full" aria-hidden="true">
          {Array.from({ length: DOTS }, (_, i) => {
            const { x, y } = polar(i / (DOTS - 1), R);
            const isLit = i < lit;
            return <circle key={i} cx={x} cy={y} r={isLit ? 2.6 : 2.2} className={isLit ? "fill-oled transition-[fill] duration-500" : "fill-dot-dim transition-[fill] duration-500"} style={isLit ? { filter: "drop-shadow(0 0 2px rgb(143 216 255 / 0.8))" } : undefined} />;
          })}
          <line x1={tickIn.x} y1={tickIn.y} x2={tickOut.x} y2={tickOut.y} className="stroke-ink" strokeWidth={1.5} strokeLinecap="round" />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pt-1">
          <span className={`font-dot dot-square text-[clamp(1rem,1.15vw,1.375rem)] font-extrabold leading-none tabular ${tempC === null ? "text-ink-3" : "text-ink"}`}>{tempC === null ? "—" : `${tempC}°`}</span>
          {isOver ? <span className="mt-1.5 h-1.5 w-1.5 animate-led-blink rounded-full bg-ink" /> : <span className="mt-1.5 h-1.5" />}
        </div>
      </div>
      <figcaption className="-mt-3 text-center">
        <span className="block text-[0.8125rem] text-ink">{shortLabel ?? label}</span>
        <span className="block font-mono text-[0.6875rem] text-ink-3">{detail}</span>
      </figcaption>
    </figure>
  );
}

export const ArcGauge = memo(ArcGaugeView);
