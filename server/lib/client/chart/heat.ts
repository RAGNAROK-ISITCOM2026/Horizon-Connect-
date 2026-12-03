// The CPU heatmap as an LED matrix: one row per PC (grouped by room), one cell per hour of the last 24 h.
// Each cell is a small block of dots on the same 6 px pitch as the power curve; its brightness is the
// hour's average CPU, and an hour with no data (PC off) keeps its LEDs off. Pure layout + painter.
import { SCHOOL, type History } from "@/lib/contract";

export const HEAT_PITCH = 6;
export const ROW_H = 18;
export const ROOM_GAP = 12;
export const HOURS = 24;

export interface HeatRow {
  readonly pcId: string;
  readonly roomIndex: number;
  /** Top of the row, CSS px. */
  readonly y: number;
  readonly isFirstOfRoom: boolean;
}

export const HEAT_ROWS: readonly HeatRow[] = (() => {
  let y = 0;
  return SCHOOL.flatMap((room, roomIndex) => {
    const rows = room.pcIds.map((pcId, i) => {
      const row = { pcId, roomIndex, y, isFirstOfRoom: i === 0 };
      y += ROW_H;
      return row;
    });
    y += ROOM_GAP;
    return rows;
  });
})();

export const HEAT_HEIGHT = (HEAT_ROWS.at(-1)?.y ?? 0) + ROW_H;

/** pcId → 24 hourly values (index 0 = oldest), padded with null when the backend sent fewer. */
export function hourlyByPc(history: History): ReadonlyMap<string, readonly (number | null)[]> {
  return new Map(history.cpuByHour.map(({ pcId, hourly }) => [pcId, Array.from({ length: HOURS }, (_, i) => hourly[hourly.length - HOURS + i] ?? null)]));
}

/** Perceptual-ish ramp: low loads stay visible, full load is the full OLED cyan. */
export const cellAlpha = (cpu: number): number => 0.14 + 0.86 * Math.pow(Math.min(100, Math.max(0, cpu)) / 100, 0.8);

export interface HeatPaint {
  readonly width: number;
  readonly hover: { readonly row: number; readonly hour: number } | null;
}

function paintCell(ctx: CanvasRenderingContext2D, x0: number, y0: number, cellW: number, value: number | null): void {
  const cols = Math.max(1, Math.floor(cellW / HEAT_PITCH) - 1);
  const rows = Math.max(1, Math.floor(ROW_H / HEAT_PITCH));
  const offset = (cellW - cols * HEAT_PITCH) / 2;
  ctx.fillStyle = value === null ? "#17181b" : `rgb(143 216 255 / ${cellAlpha(value).toFixed(3)})`;
  ctx.beginPath();
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = x0 + offset + (i + 0.5) * HEAT_PITCH;
      const y = y0 + (j + 0.5) * HEAT_PITCH;
      ctx.moveTo(x + HEAT_PITCH * 0.3, y);
      ctx.arc(x, y, HEAT_PITCH * 0.3, 0, Math.PI * 2);
    }
  }
  ctx.fill();
}

export function paintHeat(ctx: CanvasRenderingContext2D, data: ReadonlyMap<string, readonly (number | null)[]>, p: HeatPaint): void {
  ctx.clearRect(0, 0, p.width, HEAT_HEIGHT);
  const cellW = p.width / HOURS;
  HEAT_ROWS.forEach((row, r) => {
    const values = data.get(row.pcId);
    for (let h = 0; h < HOURS; h++) paintCell(ctx, h * cellW, row.y, cellW, values?.[h] ?? null);
    if (p.hover?.row === r) {
      ctx.strokeStyle = "rgb(242 240 235 / 0.55)";
      ctx.lineWidth = 1;
      ctx.strokeRect(p.hover.hour * cellW + 1.5, row.y + 0.5, cellW - 3, ROW_H - 1);
    }
  });
}

/** Row and hour under a point of the plot, or null between rooms. */
export function heatHit(x: number, y: number, width: number): { readonly row: number; readonly hour: number } | null {
  const row = HEAT_ROWS.findIndex((r) => y >= r.y && y < r.y + ROW_H);
  if (row < 0 || x < 0 || x >= width) return null;
  return { row, hour: Math.min(HOURS - 1, Math.floor((x / width) * HOURS)) };
}
