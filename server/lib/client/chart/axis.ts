// Shared by the 24 h power curve and the CPU heatmap, so their hours line up one above the other.
import { hourIn, hourLabel } from "@/lib/client/time";

/** Left gutter (power scale / PC names) and right gutter (PCs-on scale), CSS px. */
export const GUTTER_LEFT = 76;
export const GUTTER_RIGHT = 44;

export interface HourTick {
  /** 0..1 across the plot. */
  readonly x: number;
  readonly label: string;
  readonly hour: number;
}

const HOUR_MS = 3600 * 1000;

/**
 * Ticks every `every` hours of SCHOOL time between start and end. Hour boundaries are taken on UTC hours,
 * which are the school's hours for every whole-hour timezone (all the ones offered in the settings).
 */
export function hourTicks(start: number, end: number, timeZone: string, every = 3): readonly HourTick[] {
  const ticks: HourTick[] = [];
  for (let t = Math.ceil(start / HOUR_MS) * HOUR_MS; t <= end; t += HOUR_MS) {
    const hour = hourIn(t, timeZone);
    if (hour % every === 0) ticks.push({ x: (t - start) / (end - start), label: hourLabel(hour), hour });
  }
  return ticks;
}
