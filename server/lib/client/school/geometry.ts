// COPY of website/lib/school/geometry.ts (owner: website) — change it there first.
// Trimmed to what the server map needs: no camera (the map is always framed on the whole building) and the
// PC counts come from lib/contract.ts SCHOOL, the single owner of the school's rooms.
import { SCHOOL } from "@/lib/contract";

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** The framed part of the world. The map box has exactly this aspect, so world → % needs no measuring. */
export const WORLD: Rect = { x: 40, y: 70, w: 1120, h: 540 };
export const GROUND_Y = 560;
export const FACADE: Rect = { x: 80, y: 120, w: 1040, h: GROUND_Y - 120 };
export const PARAPET: Rect = { x: 70, y: 108, w: 1060, h: 14 };
export const BAND: Rect = { x: 80, y: 344, w: 1040, h: 7 };
export const DOOR: Rect = { x: 548, y: 424, w: 104, h: GROUND_Y - 424 };
export const LAMP: Rect = { x: 588, y: 404, w: 24, h: 4 };
export const ROOF_UNITS: readonly Rect[] = [
  { x: 190, y: 90, w: 76, h: 20 },
  { x: 880, y: 94, w: 120, h: 16 },
];
export const ANTENNA = { x: 1040, top: 62, bottom: 108 } as const;

/** Labo A, Labo B, Labo C upstairs; CDI and Administration downstairs (same order as SCHOOL). */
export const ROOM_GEOM: readonly Rect[] = [
  { x: 120, y: 160, w: 280, h: 140 },
  { x: 440, y: 160, w: 320, h: 140 },
  { x: 800, y: 160, w: 280, h: 140 },
  { x: 120, y: 392, w: 300, h: 128 },
  { x: 780, y: 392, w: 300, h: 128 },
];

/** Monitor rectangle of PC `pcIndex` in room `roomIndex`. */
export function monitorRect(roomIndex: number, pcIndex: number): Rect {
  const g = ROOM_GEOM[roomIndex];
  const n = SCHOOL[roomIndex].pcIds.length;
  const gap = g.w / n;
  const cx = g.x + gap * (pcIndex + 0.5);
  const w = Math.min(46, gap * 0.6);
  const h = w * 0.64;
  const deskY = g.y + g.h - 36;
  return { x: cx - w / 2, y: deskY - h - 7, w, h };
}

export function deskRect(roomIndex: number): Rect {
  const g = ROOM_GEOM[roomIndex];
  return { x: g.x + 8, y: g.y + g.h - 36, w: g.w - 16, h: 5 };
}

/** A world point in % of the map box (which has the world's aspect). */
export function worldToPercent(x: number, y: number): { left: number; top: number } {
  return { left: ((x - WORLD.x) / WORLD.w) * 100, top: ((y - WORLD.y) / WORLD.h) * 100 };
}

/** A world rectangle in % of the map box, grown by `pad` world units. */
export function rectPercent(r: Rect, pad = 0): { left: number; top: number; width: number; height: number } {
  const a = worldToPercent(r.x - pad, r.y - pad);
  const b = worldToPercent(r.x + r.w + pad, r.y + r.h + pad);
  return { left: a.left, top: a.top, width: b.left - a.left, height: b.top - a.top };
}

export const contains = (r: Rect, x: number, y: number): boolean => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
