"use client";
// Panel 04: average CPU per PC and per hour over the last 24 h (History.cpuByHour), as an LED matrix that
// shares the power curve's gutters and hours. Hover or arrow keys read one cell.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { pcLabel, SCHOOL, type History } from "@/lib/contract";
import { powerRange } from "@/lib/client/chart/power";
import { cellAlpha, HEAT_HEIGHT, HEAT_ROWS, heatHit, hourlyByPc, HOURS, paintHeat, ROW_H } from "@/lib/client/chart/heat";
import { GUTTER_LEFT, GUTTER_RIGHT } from "@/lib/client/chart/axis";
import { formatPercent, NBSP, NNBSP } from "@/lib/client/format";
import { formatHm } from "@/lib/client/time";
import { pcFullName } from "@/lib/client/derive";
import { prepareCanvas, useBoxSize } from "@/lib/client/hooks/useInView";
import { useHistory } from "@/lib/client/hooks/useLive";
import { Panel, Waiting } from "@/components/ui/Panel";
import { HourAxis, useTimeSettings } from "@/components/charts/PowerChart";

type Cell = { readonly row: number; readonly hour: number };
type Hourly = ReadonlyMap<string, readonly (number | null)[]>;

/** Gutter labels must fit 76 px: "Administration" is shortened on the drawing only (rows keep full names). */
const SHORT_ROOM: Record<string, string> = { administration: "Admin." };

function summaryOf(data: Hourly): string {
  const averages = HEAT_ROWS.map((row) => {
    const values = (data.get(row.pcId) ?? []).filter((v): v is number => v !== null);
    return { pcId: row.pcId, hours: values.length, mean: values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0 };
  });
  const busiest = averages.reduce((a, b) => (b.mean > a.mean ? b : a));
  const never = averages.filter((a) => a.hours === 0).length;
  return `Charge moyenne des processeurs heure par heure${NNBSP}: le plus chargé est ${pcFullName(busiest.pcId)} (${formatPercent(busiest.mean)} en moyenne)${never ? `, ${never} PC sans aucune mesure sur 24 heures` : ""}.`;
}

function Gutter() {
  return (
    <div className="relative shrink-0" style={{ width: GUTTER_LEFT, height: HEAT_HEIGHT }} aria-hidden="true">
      {HEAT_ROWS.map((row) => (
        <span key={row.pcId} className="absolute inset-x-0 flex items-center justify-between pr-3 font-mono text-[0.625rem] leading-none" style={{ top: row.y, height: ROW_H }}>
          <span className="uppercase tracking-[0.1em] text-ink-2">{row.isFirstOfRoom ? (SHORT_ROOM[SCHOOL[row.roomIndex].id] ?? SCHOOL[row.roomIndex].name) : ""}</span>
          <span className="text-ink-3">{pcLabel(row.pcId).replace("PC ", "")}</span>
        </span>
      ))}
    </div>
  );
}

function CellReadout({ cell, data, start, timezone, width }: { readonly cell: Cell; readonly data: Hourly; readonly start: number; readonly timezone: string; readonly width: number }) {
  const row = HEAT_ROWS[cell.row];
  const value = data.get(row.pcId)?.[cell.hour] ?? null;
  const from = start + cell.hour * 3600_000;
  const x = ((cell.hour + 0.5) / HOURS) * width;
  const isRight = cell.hour >= HOURS / 2;
  return (
    <div role="status" className={`pointer-events-none absolute z-10 w-max rounded-chip border border-rule-strong bg-night-1/95 px-3 py-2 font-mono text-[0.75rem] shadow-[0_10px_30px_rgb(0_0_0/0.5)] ${isRight ? "-translate-x-[calc(100%+16px)]" : "translate-x-4"}`} style={{ left: x, top: Math.max(0, row.y - 18) }}>
      <p className="text-ink-3">{`${pcFullName(row.pcId)} · ${formatHm(from, timezone)}–${formatHm(from + 3600_000, timezone)}`}</p>
      <p className={value === null ? "text-ink-2" : "text-oled"}>{value === null ? "Éteint ou sans mesure" : `Processeur ${formatPercent(value)}`}</p>
    </div>
  );
}

function useCellKeys(setCell: (update: (c: Cell | null) => Cell | null) => void) {
  return (event: KeyboardEvent<HTMLDivElement>): void => {
    const moves: Record<string, (c: Cell) => Cell> = {
      ArrowLeft: (c) => ({ ...c, hour: Math.max(0, c.hour - 1) }),
      ArrowRight: (c) => ({ ...c, hour: Math.min(HOURS - 1, c.hour + 1) }),
      ArrowUp: (c) => ({ ...c, row: Math.max(0, c.row - 1) }),
      ArrowDown: (c) => ({ ...c, row: Math.min(HEAT_ROWS.length - 1, c.row + 1) }),
    };
    if (event.key === "Escape") return setCell(() => null);
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    setCell((c) => move(c ?? { row: 0, hour: HOURS - 1 }));
  };
}

function HeatPlot({ history, timezone }: { readonly history: History; readonly timezone: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const size = useBoxSize(boxRef);
  const [cell, setCell] = useState<Cell | null>(null);
  const data = useMemo(() => hourlyByPc(history), [history]);
  const onKeyDown = useCellKeys(setCell);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !size) return;
    const ctx = prepareCanvas(canvas, { ...size, height: HEAT_HEIGHT });
    if (ctx) paintHeat(ctx, data, { width: size.width, hover: cell });
  }, [data, size, cell]);

  const onPointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    const rect = event.currentTarget.getBoundingClientRect();
    setCell(heatHit(event.clientX - rect.left, event.clientY - rect.top, rect.width));
  };
  return (
    <figure className="m-0 flex flex-1 flex-col">
      <div className="flex">
        <Gutter />
        <div
          ref={boxRef}
          tabIndex={0}
          aria-label="Carte de chaleur des processeurs. Flèches pour lire une case."
          onPointerMove={onPointerMove}
          onPointerLeave={() => setCell(null)}
          onBlur={() => setCell(null)}
          onKeyDown={onKeyDown}
          className="relative min-w-0 flex-1 cursor-crosshair rounded-chip focus-visible:outline-offset-4"
          style={{ height: HEAT_HEIGHT }}
        >
          <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
          {cell && size ? <CellReadout cell={cell} data={data} start={powerRange(history).start} timezone={timezone} width={size.width} /> : null}
        </div>
        <div className="shrink-0" style={{ width: GUTTER_RIGHT }} />
      </div>
      <HourAxis {...powerRange(history)} timezone={timezone} />
      <figcaption className="mt-auto pt-3 text-[0.8125rem] text-ink-3">{summaryOf(data)}</figcaption>
    </figure>
  );
}

function Scale() {
  const steps = [0, 25, 50, 75, 100];
  return (
    <div className="flex items-center gap-2 text-[0.75rem] text-ink-2" aria-hidden="true">
      <span className="h-[7px] w-[7px] rounded-full bg-dot-off ring-1 ring-rule-strong" />
      <span className="mr-2">Éteint</span>
      {steps.map((s) => <span key={s} className="h-[7px] w-[7px] rounded-full bg-oled" style={{ opacity: cellAlpha(s) }} />)}
      <span>{`0 → 100${NBSP}%`}</span>
    </div>
  );
}

export function CpuHeatmap() {
  const history = useHistory();
  const settings = useTimeSettings();
  const data = history.status === "loading" ? null : history.history;
  return (
    <Panel className="h-full" id="processeurs" index="04" title="Charge des processeurs, heure par heure" note={`Une ligne par PC, une case par heure${NNBSP}: plus la case brille, plus le PC a travaillé.`} aside={<Scale />}>
      {data && settings ? <HeatPlot history={data} timezone={settings.timezone} /> : <div style={{ height: HEAT_HEIGHT }} className="grid place-items-center"><Waiting label="Chargement de l'historique…" /></div>}
    </Panel>
  );
}
