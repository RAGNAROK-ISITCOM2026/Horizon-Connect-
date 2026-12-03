"use client";
// The selected PC's last minutes, from the live stream's trail: CPU % as a cyan line of LED dots (live),
// temperature as a thin ink line on its own scale. Memoised SVG: ~150 points, redrawn every 2 s.
import { memo } from "react";
import type { TrailSample } from "@/lib/client/live";
import { formatPercent, formatTemp } from "@/lib/client/format";

const W = 320;
const H = 96;
const PAD = 4;
/** Temperature scale of the sparkline: a school PC lives between these. */
const TEMP_MIN = 25;
const TEMP_MAX = 95;

function points(samples: readonly TrailSample[], value: (s: TrailSample) => number | null, min: number, max: number): string[] {
  const step = (W - PAD * 2) / Math.max(1, samples.length - 1);
  return samples.flatMap((s, i) => {
    const v = value(s);
    if (v === null) return [];
    const y = H - PAD - ((Math.min(max, Math.max(min, v)) - min) / (max - min)) * (H - PAD * 2);
    return [`${(PAD + i * step).toFixed(1)},${y.toFixed(1)}`];
  });
}

function SparklineView({ samples }: { readonly samples: readonly TrailSample[] }) {
  const cpu = points(samples, (s) => s.cpu, 0, 100);
  const temp = points(samples, (s) => s.tempC, TEMP_MIN, TEMP_MAX);
  const last = samples.at(-1);
  const minutes = Math.max(1, Math.round((samples.length * 2) / 60));
  const label = last
    ? `Dernières ${minutes} minutes${" "}: processeur ${formatPercent(last.cpu)} maintenant, température ${formatTemp(last.tempC)}.`
    : "Pas encore de mesures depuis l'ouverture de la page.";
  const head = cpu.at(-1)?.split(",").map(Number);
  return (
    <figure className="relative m-0">
      {cpu.length === 0 ? (
        <p className="absolute inset-x-0 top-8 text-center text-[0.8125rem] text-ink-3">
          {"Pas de charge à tracer\u202f: le PC est éteint ou silencieux depuis l'ouverture de la page."}
        </p>
      ) : null}
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full overflow-visible" role="img" aria-label={label}>
        {[25, 50, 75].map((p) => (
          <line key={p} x1={0} x2={W} y1={H - PAD - (p / 100) * (H - PAD * 2)} y2={H - PAD - (p / 100) * (H - PAD * 2)} className="stroke-rule" strokeDasharray="1 5" vectorEffect="non-scaling-stroke" />
        ))}
        <polyline points={temp.join(" ")} fill="none" className="stroke-ink-3" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        <polyline points={cpu.join(" ")} fill="none" className="stroke-oled" strokeWidth={2} strokeDasharray="0.1 4.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        {head ? <circle cx={head[0]} cy={head[1]} r={3} className="fill-oled" /> : null}
      </svg>
      <figcaption className="mt-2 flex justify-between font-mono text-[0.6875rem] uppercase tracking-[0.12em] text-ink-3">
        <span className="flex items-center gap-1.5"><span className="h-[2px] w-3 bg-oled" />CPU</span>
        <span className="flex items-center gap-1.5"><span className="h-px w-3 bg-ink-3" />Temp.</span>
        <span>{samples.length > 1 ? `${minutes}${" "}min` : "en direct"}</span>
      </figcaption>
    </figure>
  );
}

export const Sparkline = memo(SparklineView);
