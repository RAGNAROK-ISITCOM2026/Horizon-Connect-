// The school at night, in world units: the same building as the prototype's SVG (ROOM_GEOM, viewBox
// "40 70 1120 540"). The LED school (components/ui/DotSchool.tsx) samples this geometry onto a dot grid.
import type { Camera } from "@/lib/types";

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** The framed part of the world at zoom 1. */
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
/** Antenna mast and its beacon (a live light: cyan). */
export const ANTENNA = { x: 1040, top: 62, bottom: 108 } as const;

/** Lab A, Lab B, Lab C upstairs; CDI and Administration downstairs (same order as initialRooms()). */
export const ROOM_GEOM: readonly Rect[] = [
  { x: 120, y: 160, w: 280, h: 140 },
  { x: 440, y: 160, w: 320, h: 140 },
  { x: 800, y: 160, w: 280, h: 140 },
  { x: 120, y: 392, w: 300, h: 128 },
  { x: 780, y: 392, w: 300, h: 128 },
];
export const PCS_PER_ROOM: readonly number[] = [4, 5, 4, 3, 2];

/** Monitor rectangle of PC `pcIndex` in room `roomIndex` (prototype's monitorMarkup). */
export function monitorRect(roomIndex: number, pcIndex: number): Rect {
  const g = ROOM_GEOM[roomIndex];
  const n = PCS_PER_ROOM[roomIndex];
  const gap = g.w / n;
  const cx = g.x + gap * (pcIndex + 0.5);
  const w = Math.min(46, gap * 0.6);
  const h = w * 0.64;
  const deskY = g.y + g.h - 36;
  return { x: cx - w / 2, y: deskY - h - 7, w, h };
}

/** Desk line of a room. */
export function deskRect(roomIndex: number): Rect {
  const g = ROOM_GEOM[roomIndex];
  return { x: g.x + 8, y: g.y + g.h - 36, w: g.w - 16, h: 5 };
}

export const DEFAULT_CAMERA: Camera = { x: WORLD.x + WORLD.w / 2, y: WORLD.y + WORLD.h / 2, zoom: 1 };
/** Inside Labo B's window (the prototype's LAB_B_CENTRE), close enough to read each monitor. */
export const LAB_B_CAMERA: Camera = { x: 600, y: 238, zoom: 3.4 };

/**
 * Where a world point lands, in % of the DotSchool box, at the default camera with the box's own aspect.
 * Lets sections overlay DOM (room buttons, labels) on the LED school. `aspect` = box width / height.
 */
export function worldToPercent(x: number, y: number, aspect: number): { left: number; top: number } {
  const worldAspect = WORLD.w / WORLD.h;
  // "meet" fit: the world spans the full width when the box is taller than the world, else the full height.
  const spanW = aspect <= worldAspect ? WORLD.w : WORLD.h * aspect;
  const spanH = aspect <= worldAspect ? WORLD.w / aspect : WORLD.h;
  return {
    left: ((x - (DEFAULT_CAMERA.x - spanW / 2)) / spanW) * 100,
    top: ((y - (DEFAULT_CAMERA.y - spanH / 2)) / spanH) * 100,
  };
}

/** A room's rectangle in % of the DotSchool box (default camera), for overlaying a <button> on it. */
export function roomRectPercent(roomIndex: number, aspect: number, pad = 6): { left: number; top: number; width: number; height: number } {
  const g = ROOM_GEOM[roomIndex];
  const a = worldToPercent(g.x - pad, g.y - pad, aspect);
  const b = worldToPercent(g.x + g.w + pad, g.y + g.h + pad, aspect);
  return { left: a.left, top: a.top, width: b.left - a.left, height: b.top - a.top };
}

export const contains = (r: Rect, x: number, y: number): boolean => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
