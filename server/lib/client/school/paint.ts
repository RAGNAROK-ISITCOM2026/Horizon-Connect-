// The LED school of the server map. ADAPTED from website/lib/school/paint.ts (owner: website) — keep the
// tones and the dot look in step with it; change the shared look there first.
// Differences: the building is classified ONCE per size (it never moves here: no camera), and only the
// live parts are painted each frame — room light, 18 monitors whose brightness follows their CPU, and the
// alert markers (a blinking ink LED above the monitor: never red, an alert is a state, not an action).
import { SCHOOL } from "@/lib/contract";
import {
  ANTENNA, BAND, contains, deskRect, DOOR, FACADE, GROUND_Y, LAMP, monitorRect, PARAPET, ROOF_UNITS, ROOM_GEOM, WORLD,
  type Rect,
} from "@/lib/client/school/geometry";

/** Static tones (same values as the website's TONES). */
const STATIC_TONES = [
  { key: "facade", color: "#1e2024", r: 0.24 },
  { key: "outline", color: "#34373d", r: 0.28 },
  { key: "desk", color: "#2a2c31", r: 0.26 },
  { key: "sky", color: "#24262b", r: 0.2 },
  { key: "star", color: "#a8a6a0", r: 0.22 },
  { key: "lamp", color: "#a8a6a0", r: 0.28 },
  { key: "glass", color: "#0e0f12", r: 0.3 },
  { key: "beacon", color: "#8fd8ff", r: 0.34 },
] as const;
type StaticTone = (typeof STATIC_TONES)[number]["key"];
const TONE_INDEX = Object.fromEntries(STATIC_TONES.map((t, i) => [t.key, i])) as Record<StaticTone, number>;

export interface MapPc {
  readonly isOn: boolean;
  /** 0-100 or null. */
  readonly cpu: number | null;
  readonly isStale: boolean;
  readonly hasAlert: boolean;
}

/** Where every dot goes, computed once per size: flat lists of dot centres (x, y, x, y, …) in CSS px. */
export interface MapLayout {
  readonly width: number;
  readonly height: number;
  readonly pitch: number;
  readonly statics: readonly number[][];
  readonly interiors: readonly number[][];
  readonly monitors: readonly number[][];
  readonly markers: readonly number[][];
}

const MONITORS: readonly { readonly rect: Rect; readonly room: number }[] = SCHOOL.flatMap((room, ri) =>
  room.pcIds.map((_, pi) => ({ rect: monitorRect(ri, pi), room: ri })),
);
const ROOF_PARTS: readonly Rect[] = [PARAPET, ...ROOF_UNITS];

function nearEdge(r: Rect, x: number, y: number, pw: number): boolean {
  return contains(r, x, y) && (x - r.x < pw || r.x + r.w - x < pw || y - r.y < pw || r.y + r.h - y < pw);
}

/** Deterministic hash in [0, 1) per cell, so stars never flicker between frames. */
function hash(i: number, j: number): number {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

type Cell = { readonly kind: "static"; readonly tone: StaticTone } | { readonly kind: "monitor" | "interior"; readonly index: number };

function roomCell(ri: number, x: number, y: number, pw: number): Cell {
  const half = pw * 0.25;
  const monitor = MONITORS.findIndex((m) => m.room === ri && x >= m.rect.x - half && x < m.rect.x + m.rect.w + half && y >= m.rect.y - half && y < m.rect.y + m.rect.h + half);
  if (monitor >= 0) return { kind: "monitor", index: monitor };
  if (contains(deskRect(ri), x, y)) return { kind: "static", tone: "desk" };
  const g = ROOM_GEOM[ri];
  if (nearEdge(g, x, y, pw * 0.6)) return { kind: "static", tone: "outline" };
  const isMullion = [1, 2].some((k) => Math.abs(x - (g.x + (g.w * k) / 3)) < pw * 0.3) || Math.abs(y - (g.y + 30)) < pw * 0.3;
  if (isMullion && pw < 12) return { kind: "static", tone: "outline" };
  return { kind: "interior", index: ri };
}

function buildingTone(x: number, y: number, pw: number): StaticTone | null {
  if (contains(LAMP, x, y)) return "lamp";
  if (contains(DOOR, x, y)) return nearEdge(DOOR, x, y, pw * 0.6) ? "outline" : "glass";
  if (contains(BAND, x, y)) return "outline";
  for (const r of ROOF_PARTS) if (contains(r, x, y)) return nearEdge(r, x, y, pw * 0.6) ? "outline" : "facade";
  if (contains(FACADE, x, y)) return nearEdge(FACADE, x, y, pw * 0.6) ? "outline" : "facade";
  if (Math.abs(x - ANTENNA.x) < pw * 0.5 && y > ANTENNA.top && y < ANTENNA.bottom) return "outline";
  return null;
}

function skyTone(i: number, j: number, y: number, pw: number): StaticTone | null {
  if (Math.abs(y - GROUND_Y) < pw * 0.5) return "outline";
  if (y > GROUND_Y) return null;
  const h = hash(i, j);
  if (h < 0.012) return "star";
  return h > 1 - 1 / 9 ? "sky" : null;
}

function cellAt(i: number, j: number, x: number, y: number, pw: number): Cell | null {
  if (Math.hypot(x - ANTENNA.x, y - (ANTENNA.top - 2)) < Math.max(4, pw * 0.6)) return { kind: "static", tone: "beacon" };
  const ri = ROOM_GEOM.findIndex((g) => x >= g.x - pw * 0.25 && x < g.x + g.w + pw * 0.25 && y >= g.y && y < g.y + g.h);
  if (ri >= 0) return roomCell(ri, x, y, pw);
  const tone = buildingTone(x, y, pw) ?? skyTone(i, j, y, pw);
  return tone ? { kind: "static", tone } : null;
}

/** The marker of a PC: the dot column above its monitor's centre, one free row between them. */
function markerCells(pitch: number, scale: number): number[][] {
  return MONITORS.map(({ rect }) => {
    const i = Math.floor(((rect.x + rect.w / 2 - WORLD.x) * scale) / pitch);
    const j = Math.floor(((rect.y - WORLD.y) * scale) / pitch) - 2;
    return [(i + 0.5) * pitch, (j + 0.5) * pitch];
  });
}

export function layoutMap(width: number, height: number, pitch: number): MapLayout {
  const statics: number[][] = STATIC_TONES.map(() => []);
  const interiors: number[][] = SCHOOL.map(() => []);
  const monitors: number[][] = MONITORS.map(() => []);
  const scale = Math.min(width / WORLD.w, height / WORLD.h);
  const pw = pitch / scale;
  const cols = Math.ceil(width / pitch);
  const rows = Math.ceil(height / pitch);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const sx = (i + 0.5) * pitch;
      const sy = (j + 0.5) * pitch;
      const cell = cellAt(i, j, WORLD.x + sx / scale, WORLD.y + sy / scale, pw);
      if (!cell) continue;
      if (cell.kind === "static") statics[TONE_INDEX[cell.tone]].push(sx, sy);
      else (cell.kind === "monitor" ? monitors : interiors)[cell.index].push(sx, sy);
    }
  }
  return { width, height, pitch, statics, interiors, monitors, markers: markerCells(pitch, scale) };
}

function dots(ctx: CanvasRenderingContext2D, list: readonly number[], r: number, isSquare: boolean): void {
  ctx.beginPath();
  for (let k = 0; k < list.length; k += 2) {
    if (isSquare) ctx.rect(list[k] - r, list[k + 1] - r, r * 2, r * 2);
    else {
      ctx.moveTo(list[k] + r, list[k + 1]);
      ctx.arc(list[k], list[k + 1], r, 0, Math.PI * 2);
    }
  }
  ctx.fill();
}

/** The building, sky and desks: painted once per size into an offscreen canvas, then blitted. */
export function paintStatic(ctx: CanvasRenderingContext2D, layout: MapLayout): void {
  ctx.clearRect(0, 0, layout.width, layout.height);
  STATIC_TONES.forEach((tone, t) => {
    ctx.fillStyle = tone.color;
    dots(ctx, layout.statics[t], tone.r * layout.pitch, false);
  });
}

export interface LiveFrame {
  readonly pcs: readonly MapPc[];
  readonly now: number;
  readonly isReduced: boolean;
}

/** Room light: the share of the room's PCs that are on, weighted up by their load. */
function roomLight(pcs: readonly MapPc[], room: number): number {
  const members = MONITORS.flatMap((m, i) => (m.room === room ? [pcs[i]] : []));
  const lit = members.reduce((sum, pc) => sum + (pc?.isOn ? 0.6 + 0.4 * ((pc.cpu ?? 0) / 100) : 0), 0);
  return members.length ? lit / members.length : 0;
}

function paintInteriors(ctx: CanvasRenderingContext2D, layout: MapLayout, pcs: readonly MapPc[]): void {
  layout.interiors.forEach((list, room) => {
    const light = roomLight(pcs, room);
    ctx.fillStyle = light > 0 ? `rgb(143 216 255 / ${(0.05 + light * 0.22).toFixed(3)})` : "#0e0f12";
    dots(ctx, list, 0.3 * layout.pitch, false);
  });
}

/** Halo in additive mode: one wide faint pass, stronger with CPU (no per-dot shadowBlur, too costly). */
function paintHalo(ctx: CanvasRenderingContext2D, list: readonly number[], pitch: number, strength: number): void {
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = strength;
  ctx.fillStyle = "#8fd8ff";
  dots(ctx, list, pitch * 0.95, false);
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
}

function paintMonitor(ctx: CanvasRenderingContext2D, list: readonly number[], pc: MapPc | undefined, f: LiveFrame & { pitch: number; phase: number }): void {
  const r = 0.32 * f.pitch;
  if (!pc || !pc.isOn) {
    ctx.fillStyle = "#2e3137";
    dots(ctx, list, r * 0.94, true);
    return;
  }
  if (pc.isStale) {
    ctx.fillStyle = "#3f7894";
    dots(ctx, list, r, true);
    return;
  }
  const load = (pc.cpu ?? 0) / 100;
  // Phosphor breathing, deeper on an idle screen than on a busy one; frozen with reduced motion.
  const breath = f.isReduced ? 1 : 1 - (1 - load) * 0.18 * (0.5 + 0.5 * Math.cos(f.phase));
  ctx.globalAlpha = (0.5 + 0.5 * load) * breath;
  ctx.fillStyle = "#8fd8ff";
  dots(ctx, list, r, true);
  ctx.globalAlpha = 1;
  paintHalo(ctx, list, f.pitch, 0.03 + 0.12 * load);
}

function paintMarkers(ctx: CanvasRenderingContext2D, layout: MapLayout, f: LiveFrame): void {
  const isShown = f.isReduced || Math.floor(f.now / 600) % 2 === 0;
  layout.markers.forEach(([x, y], i) => {
    if (!f.pcs[i]?.hasAlert) return;
    const r = 0.42 * layout.pitch;
    // Blinks between ink and ink-3, never fully dark, so a screenshot or a glance still catches it.
    ctx.fillStyle = isShown ? "#f2f0eb" : "#8a8883";
    dots(ctx, [x, y], r, false);
    ctx.globalAlpha = isShown ? 0.22 : 0.08;
    dots(ctx, [x, y], layout.pitch * 1.4, false);
    ctx.globalAlpha = 1;
  });
}

/** Paints the live parts over the blitted static layer. `ctx` is scaled to CSS px. */
export function paintLive(ctx: CanvasRenderingContext2D, layout: MapLayout, staticLayer: CanvasImageSource, f: LiveFrame): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.drawImage(staticLayer, 0, 0);
  ctx.restore();
  paintInteriors(ctx, layout, f.pcs);
  const phase = (2 * Math.PI * f.now) / 2400;
  layout.monitors.forEach((list, i) => paintMonitor(ctx, list, f.pcs[i], { ...f, pitch: layout.pitch, phase }));
  paintMarkers(ctx, layout, f);
}

/** Whether frames change on their own (breathing, blinking markers), so the loop must keep repainting. */
export const isMapAnimating = (f: LiveFrame): boolean => !f.isReduced && f.pcs.some((pc) => (pc.isOn && !pc.isStale) || pc.hasAlert);
