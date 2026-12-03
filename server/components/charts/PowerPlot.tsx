"use client";
// The plot of the 24 h curve: the LED canvas, the PCs-on line (thin ink, its own 0-18 scale), the pulsing
// live head and the crosshair. Pointer and keyboard both move the crosshair (← → Début Fin, Échap).
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { History, Settings } from "@/lib/contract";
import { buildPowerModel, columnTopY, paintPower, type PowerModel } from "@/lib/client/chart/power";
import { formatKw, formatNumber, NBSP, withUnit } from "@/lib/client/format";
import { formatHm } from "@/lib/client/time";
import { PC_TOTAL } from "@/lib/client/derive";
import { prepareCanvas, useBoxSize } from "@/lib/client/hooks/useInView";

export const PLOT_HEIGHT = 252;
const PITCH = 6;

export interface PowerPlotProps {
  readonly history: History;
  readonly liveWatts: number | null;
  readonly settings: Pick<Settings, "timezone" | "nightStartHour" | "nightEndHour">;
  readonly onModel: (model: PowerModel) => void;
}

function PcsOnLine({ model, width }: { readonly model: PowerModel; readonly width: number }) {
  const points = model.columns.flatMap((c, i) =>
    c.pcsOn === null ? [] : [`${((i + 0.5) * PITCH).toFixed(1)},${(PLOT_HEIGHT - (c.pcsOn / PC_TOTAL) * (PLOT_HEIGHT - 4)).toFixed(1)}`],
  );
  return (
    <svg className="pointer-events-none absolute inset-0" width={width} height={PLOT_HEIGHT} aria-hidden="true">
      <polyline points={points.join(" ")} fill="none" className="stroke-ink-2" strokeWidth={1} strokeLinejoin="round" opacity={0.7} />
    </svg>
  );
}

function Readout({ model, index, timezone }: { readonly model: PowerModel; readonly index: number; readonly timezone: string }) {
  const column = model.columns[index];
  const x = (index + 0.5) * PITCH;
  const isRight = x > (model.columns.length * PITCH) / 2;
  const top = columnTopY(model, index, { height: PLOT_HEIGHT, pitch: PITCH });
  const isLast = index === model.columns.length - 1;
  return (
    <>
      <div className="pointer-events-none absolute inset-y-0 w-px bg-ink/40" style={{ left: x }} aria-hidden="true" />
      <div className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-ink bg-night-0" style={{ left: x, top }} aria-hidden="true" />
      <div
        role="status"
        className={`pointer-events-none absolute top-2 z-10 w-max rounded-chip border border-rule-strong bg-night-1/95 px-3 py-2 font-mono text-[0.75rem] text-ink shadow-[0_10px_30px_rgb(0_0_0/0.5)] ${isRight ? "-translate-x-[calc(100%+12px)]" : "translate-x-3"}`}
        style={{ left: x }}
      >
        <p className="text-ink-3">{isLast ? "En ce moment" : `${formatHm(column.at, timezone)}${column.isNight ? " · nuit" : ""}`}</p>
        <p className="mt-0.5 text-oled">{column.watts === null ? "Pas de mesure" : `≈${NBSP}${withUnit(formatKw(column.watts), "kW")}`}</p>
        {column.pcsOn !== null ? <p className="text-ink-2">{`${formatNumber(column.pcsOn, 1)} PC allumés`}</p> : null}
      </div>
    </>
  );
}

function usePlotKeys(count: number, setHover: (update: (h: number | null) => number | null) => void) {
  return (event: KeyboardEvent<HTMLDivElement>): void => {
    const moves: Record<string, (h: number) => number> = {
      ArrowLeft: (h) => Math.max(0, h - 1),
      ArrowRight: (h) => Math.min(count - 1, h + 1),
      Home: () => 0,
      End: () => count - 1,
    };
    if (event.key === "Escape") return setHover(() => null);
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    setHover((h) => move(h ?? count - 1));
  };
}

export function PowerPlot({ history, liveWatts, settings, onModel }: PowerPlotProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const size = useBoxSize(boxRef);
  const [hover, setHover] = useState<number | null>(null);
  const columns = size ? Math.max(24, Math.floor(size.width / PITCH)) : 0;
  const model = useMemo(() => (columns ? buildPowerModel({ history, columns, liveWatts, settings }) : null), [history, columns, liveWatts, settings]);
  const onKeyDown = usePlotKeys(columns, setHover);

  useEffect(() => {
    if (model) onModel(model);
  }, [model, onModel]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !size || !model) return;
    const ctx = prepareCanvas(canvas, { ...size, height: PLOT_HEIGHT });
    if (ctx) paintPower(ctx, model, { width: size.width, height: PLOT_HEIGHT, pitch: PITCH, hoverColumn: hover });
  }, [model, size, hover]);

  const onPointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    const rect = event.currentTarget.getBoundingClientRect();
    setHover(Math.min(columns - 1, Math.max(0, Math.floor((event.clientX - rect.left) / PITCH))));
  };
  const last = model ? model.columns.length - 1 : 0;
  return (
    <div
      ref={boxRef}
      tabIndex={0}
      aria-label="Courbe de puissance sur 24 heures. Flèches gauche et droite pour lire les valeurs."
      onPointerMove={onPointerMove}
      onPointerLeave={() => setHover(null)}
      onKeyDown={onKeyDown}
      onBlur={() => setHover(null)}
      className="relative w-full cursor-crosshair rounded-chip focus-visible:outline-offset-4"
      style={{ height: PLOT_HEIGHT }}
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
      {model && size ? <PcsOnLine model={model} width={size.width} /> : null}
      {model ? (
        <span aria-hidden="true" className="pointer-events-none absolute" style={{ left: (last + 0.5) * PITCH, top: columnTopY(model, last, { height: PLOT_HEIGHT, pitch: PITCH }) }}>
          <span className="absolute left-0 top-0 h-2 w-2 animate-head rounded-full bg-oled" />
          <span className="absolute left-0 top-0 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-oled shadow-[0_0_10px_rgb(143_216_255/0.9)]" />
        </span>
      ) : null}
      {model && hover !== null ? <Readout model={model} index={hover} timezone={settings.timezone} /> : null}
    </div>
  );
}
