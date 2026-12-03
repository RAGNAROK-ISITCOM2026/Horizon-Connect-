// The 24 h power curve as an LED panel: one column of dots per time slice, lit from the bottom up to the
// slice's average power. Night slices keep their off LEDs at the dot-dim tone (the school should be dark
// there). Pure layout + a canvas painter; no React.
import type { History, Settings } from "@/lib/contract";
import { hourIn, isNightHour } from "@/lib/client/time";

export const DAY_MS = 24 * 3600 * 1000;

export interface PowerColumn {
  /** Start of the slice, ms. */
  readonly at: number;
  /** Average watts over the slice, null when no point fell in it. */
  readonly watts: number | null;
  readonly pcsOn: number | null;
  readonly isNight: boolean;
}

export interface PowerModel {
  readonly start: number;
  readonly end: number;
  readonly columns: readonly PowerColumn[];
  /** Top of the scale, watts: a round number above the day's peak. */
  readonly maxWatts: number;
}

/** 0,5 / 1 / 2 / 2,5 / 5 × 10^n kW: the first one above the peak, never under 1 kW. */
function niceCeil(watts: number): number {
  const value = Math.max(1000, watts * 1.08);
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * magnitude >= value) ?? 10;
  return step * magnitude;
}

/** The time range ends one bucket after the last point (the live head sits there). */
export function powerRange(history: History): { readonly start: number; readonly end: number } {
  const last = history.points.at(-1);
  const end = last ? Date.parse(last.at) + history.stepSeconds * 1000 : 0;
  return { start: end - DAY_MS, end };
}

interface ModelInput {
  readonly history: History;
  readonly columns: number;
  readonly liveWatts: number | null;
  readonly settings: Pick<Settings, "timezone" | "nightStartHour" | "nightEndHour">;
}

export function buildPowerModel({ history, columns, liveWatts, settings }: ModelInput): PowerModel {
  const { start, end } = powerRange(history);
  const span = (end - start) / columns;
  const sums = Array.from({ length: columns }, () => ({ watts: 0, pcs: 0, n: 0 }));
  for (const point of history.points) {
    const i = Math.floor((Date.parse(point.at) - start) / span);
    if (i < 0 || i >= columns) continue;
    sums[i].watts += point.watts;
    sums[i].pcs += point.pcsOn;
    sums[i].n += 1;
  }
  const cols = sums.map((sum, i): PowerColumn => {
    const at = start + i * span;
    const isNight = isNightHour(hourIn(at + span / 2, settings.timezone), settings);
    return sum.n ? { at, watts: sum.watts / sum.n, pcsOn: sum.pcs / sum.n, isNight } : { at, watts: null, pcsOn: null, isNight };
  });
  // The last column is "now": the live value wins over the minute-old bucket.
  if (liveWatts !== null && cols.length) cols[cols.length - 1] = { ...cols[cols.length - 1], watts: liveWatts };
  const peak = cols.reduce((max, c) => Math.max(max, c.watts ?? 0), 0);
  return { start, end, columns: cols, maxWatts: niceCeil(peak) };
}

export interface PowerPaint {
  readonly width: number;
  readonly height: number;
  readonly pitch: number;
  readonly hoverColumn: number | null;
}

const OFF = "#17181b";
const NIGHT_OFF = "#2a2c31";

function litRows(watts: number | null, maxWatts: number, rows: number): number {
  if (watts === null || watts <= 0) return 0;
  return Math.max(1, Math.round((watts / maxWatts) * rows));
}

/** Paints every LED: off, night-off, lit body (fading down), lit top. `ctx` is scaled to CSS px. */
export function paintPower(ctx: CanvasRenderingContext2D, model: PowerModel, p: PowerPaint): void {
  ctx.clearRect(0, 0, p.width, p.height);
  const rows = Math.floor(p.height / p.pitch);
  const r = p.pitch * 0.3;
  // Night band: a faint wash behind the night columns, so the hours the school should be dark stand out.
  ctx.fillStyle = "rgb(242 240 235 / 0.025)";
  model.columns.forEach((column, i) => {
    if (column.isNight) ctx.fillRect(i * p.pitch, 0, p.pitch, p.height);
  });
  model.columns.forEach((column, i) => {
    const x = (i + 0.5) * p.pitch;
    const lit = litRows(column.watts, model.maxWatts, rows);
    const isHover = p.hoverColumn === i;
    for (let j = 0; j < rows; j++) {
      const y = p.height - (j + 0.5) * p.pitch;
      if (j < lit) {
        const isTop = j === lit - 1;
        ctx.fillStyle = isTop || isHover ? "#8fd8ff" : `rgb(143 216 255 / ${(0.16 + 0.5 * (j / Math.max(1, lit))).toFixed(3)})`;
      } else ctx.fillStyle = column.isNight ? NIGHT_OFF : OFF;
      ctx.beginPath();
      ctx.arc(x, y, j < lit && j === lit - 1 ? r * 1.15 : r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

/** Height (CSS px from the top) of a column's top LED, for the live head and the crosshair dot. */
export function columnTopY(model: PowerModel, index: number, p: Pick<PowerPaint, "height" | "pitch">): number {
  const rows = Math.floor(p.height / p.pitch);
  const lit = litRows(model.columns[index]?.watts ?? null, model.maxWatts, rows);
  return p.height - (Math.max(1, lit) - 0.5) * p.pitch;
}
