// The LED school: samples the school geometry onto a screen-space dot grid and paints only the lit dots
// (the off LEDs are the CSS `dot-grid` background behind the canvas, aligned to the same pitch).
// The grid stays still while the camera moves, so the building slides through the LEDs like a real panel.
// Canvas 2D, not WebGL: a few thousand static dots draw faster and with less risk in 2D.
import type { Camera, PcState, Room } from "@/lib/types";
import { pcState } from "@/lib/demo/rooms";
import { glyphRows } from "@/lib/oled/font";
import {
  ANTENNA, BAND, contains, deskRect, DOOR, FACADE, GROUND_Y, LAMP, monitorRect, PARAPET, ROOF_UNITS, ROOM_GEOM, WORLD,
  type Rect,
} from "@/lib/school/geometry";

/** Dot tones, painted in this order. */
const TONES = [
  { key: "facade", color: "#1e2024", r: 0.24, square: false },
  { key: "glass", color: "#0e0f12", r: 0.3, square: false },
  { key: "outline", color: "#34373d", r: 0.28, square: false },
  { key: "desk", color: "#2a2c31", r: 0.26, square: false },
  { key: "monOff", color: "#2e3137", r: 0.3, square: true },
  { key: "sky", color: "#24262b", r: 0.2, square: false },
  { key: "star", color: "#a8a6a0", r: 0.22, square: false },
  { key: "starBright", color: "#f2f0eb", r: 0.26, square: false },
  { key: "lamp", color: "#a8a6a0", r: 0.28, square: false },
  { key: "wash", color: "rgb(143 216 255 / 0.16)", r: 0.3, square: false },
  { key: "washHigh", color: "rgb(143 216 255 / 0.28)", r: 0.3, square: false },
  { key: "dying", color: "#3f7894", r: 0.34, square: false },
  { key: "cyan", color: "#8fd8ff", r: 0.34, square: false },
  { key: "cyanBusy", color: "#8fd8ff", r: 0.36, square: true },
  { key: "message", color: "#f2f0eb", r: 0.34, square: false },
] as const;
type ToneKey = (typeof TONES)[number]["key"];
const TONE_INDEX = Object.fromEntries(TONES.map((t, i) => [t.key, i])) as Record<ToneKey, number>;
const GLOW_TONES: ReadonlySet<ToneKey> = new Set(["cyan", "cyanBusy"]);

export interface SchoolFrame {
  readonly width: number;
  readonly height: number;
  readonly pitch: number;
  readonly rooms: readonly Room[];
  readonly camera: Camera;
  /** 0..1: how many stars are out. */
  readonly stars: number;
  /** Text composed from the grid's own dots (5×7 font, ASCII uppercase), or null. */
  readonly message: string | null;
  readonly now: number;
  /** Per flat PC index: performance.now() when it went from lit to off (tube collapse), if recent. */
  readonly dyingSince: ReadonlyMap<number, number>;
  /** ms since the raster power-on started, or null when there is no boot sequence. */
  readonly bootElapsed: number | null;
  readonly isReduced: boolean;
}

interface Monitor { readonly rect: Rect; readonly state: PcState; readonly flat: number; readonly room: number }

// Short on purpose: a longer raster left the first screen dark for ~1 s on slow devices.
const BOOT_MS = 300;
const ROOF_PARTS: readonly Rect[] = [PARAPET, ...ROOF_UNITS];
const DYING_MS = 240;

function nearEdge(r: Rect, x: number, y: number, pw: number): boolean {
  return contains(r, x, y) && (x - r.x < pw || r.x + r.w - x < pw || y - r.y < pw || r.y + r.h - y < pw);
}

/** Cheap deterministic hash in [0, 1) for a cell, so stars do not flicker between frames. */
function hash(i: number, j: number): number {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function monitorsOf(rooms: readonly Room[]): Monitor[] {
  let flat = 0;
  return rooms.flatMap((room, ri) => room.pcs.map((pc, pi) => ({ rect: monitorRect(ri, pi), state: pcState(pc), flat: flat++, room: ri })));
}

/** Room light, as the prototype's wash: idle monitors count 1, busy 0.5. */
function roomGlow(rooms: readonly Room[]): number[] {
  return rooms.map((room) => {
    const light = room.pcs.reduce((sum, pc) => sum + (pcState(pc) === "off" ? 0 : pcState(pc) === "busy" ? 0.5 : 1), 0);
    return light ? Math.min(1, 0.18 + light * 0.2) : 0;
  });
}

function monitorTone(m: Monitor, f: SchoolFrame, x: number, y: number, pw: number): ToneKey {
  const since = f.dyingSince.get(m.flat);
  if (m.state === "off" && since !== undefined && f.now - since < DYING_MS) {
    // Old-tube collapse: a horizontal line, then a point, then nothing (80 ms each).
    const e = f.now - since;
    const cy = m.rect.y + m.rect.h / 2;
    const cx = m.rect.x + m.rect.w / 2;
    if (e < 80) return Math.abs(y - cy) < pw / 2 ? "cyan" : "monOff";
    if (e < 160) return Math.abs(y - cy) < pw / 2 && Math.abs(x - cx) < pw ? "dying" : "monOff";
    return "monOff";
  }
  if (m.state === "off") return "monOff";
  // A warned PC blinks (1.2 s period) while its user's countdown runs.
  if (m.state === "warned" && !f.isReduced && Math.floor(f.now / 600) % 2 === 1) return "dying";
  return m.state === "busy" ? "cyanBusy" : "cyan";
}

function roomTone(ri: number, f: SchoolFrame, ctx: { x: number; y: number; pw: number; mons: Monitor[]; glow: number[] }): ToneKey {
  const { x, y, pw } = ctx;
  const g = ROOM_GEOM[ri];
  const half = pw * 0.25;
  for (const m of ctx.mons) {
    if (m.room !== ri) continue;
    const r = m.rect;
    if (x >= r.x - half && x < r.x + r.w + half && y >= r.y - half && y < r.y + r.h + half) {
      return monitorTone(m, f, x, y, pw);
    }
  }
  if (contains(deskRect(ri), x, y)) return "desk";
  if (nearEdge(g, x, y, pw * 0.6)) return "outline";
  const isMullion = [1, 2].some((k) => Math.abs(x - (g.x + (g.w * k) / 3)) < pw * 0.3) || Math.abs(y - (g.y + 30)) < pw * 0.3;
  if (isMullion && pw < 12) return "outline";
  const glow = ctx.glow[ri];
  if (glow > 0.6) return "washHigh";
  return glow > 0 ? "wash" : "glass";
}

function buildingTone(x: number, y: number, pw: number): ToneKey | null {
  if (contains(LAMP, x, y)) return "lamp";
  if (contains(DOOR, x, y)) return nearEdge(DOOR, x, y, pw * 0.6) ? "outline" : "glass";
  if (contains(BAND, x, y)) return "outline";
  for (const r of ROOF_PARTS) if (contains(r, x, y)) return nearEdge(r, x, y, pw * 0.6) ? "outline" : "facade";
  if (contains(FACADE, x, y)) return nearEdge(FACADE, x, y, pw * 0.6) ? "outline" : "facade";
  if (Math.abs(x - ANTENNA.x) < pw * 0.5 && y > ANTENNA.top && y < ANTENNA.bottom) return "outline";
  return null;
}

function skyTone(i: number, j: number, y: number, pw: number, stars: number): ToneKey | null {
  if (Math.abs(y - GROUND_Y) < pw * 0.5) return "outline";
  if (y > GROUND_Y) return null;
  const h = hash(i, j);
  if (h < 0.004 + stars * 0.03) return h < 0.002 + stars * 0.006 ? "starBright" : "star";
  return h > 1 - 1 / 9 ? "sky" : null;
}

/** Cells lit by the message, in screen cells: centred, upper third, each font bit = k×k cells. */
function messageCells(message: string, cols: number, rows: number): Set<number> {
  const cells = new Set<number>();
  const textW = message.length * 6 - 1;
  const k = Math.max(1, Math.floor((cols * 0.8) / textW));
  const left = Math.floor((cols - textW * k) / 2);
  const top = Math.max(1, Math.floor(rows * 0.18));
  [...message].forEach((ch, n) =>
    glyphRows(ch).forEach((row, r) => [...row].forEach((bit, c) => {
      if (bit !== "1") return;
      for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) cells.add((top + r * k + dy) * cols + left + (n * 6 + c) * k + dx);
    })),
  );
  return cells;
}

/** Classifies every grid cell; returns, per tone, the flat list of dot centres (x, y, x, y, …) in CSS px. */
export function classify(f: SchoolFrame): number[][] {
  const out: number[][] = TONES.map(() => []);
  const cols = Math.ceil(f.width / f.pitch);
  const rows = Math.ceil(f.height / f.pitch);
  const scale = Math.min(f.width / WORLD.w, f.height / WORLD.h) * f.camera.zoom;
  const pw = f.pitch / scale;
  const ctx = { x: 0, y: 0, pw, mons: monitorsOf(f.rooms), glow: roomGlow(f.rooms) };
  const message = f.message ? messageCells(f.message, cols, rows) : null;
  const shown = f.bootElapsed === null ? Infinity : (f.bootElapsed / BOOT_MS) * cols * rows;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      if (j * cols + i > shown) continue;
      const sx = (i + 0.5) * f.pitch;
      const sy = (j + 0.5) * f.pitch;
      ctx.x = f.camera.x + (sx - f.width / 2) / scale;
      ctx.y = f.camera.y + (sy - f.height / 2) / scale;
      const tone = cellTone(i, j, f, ctx, message, cols);
      if (tone) out[TONE_INDEX[tone]].push(sx, sy);
    }
  }
  return out;
}

function cellTone(i: number, j: number, f: SchoolFrame, ctx: { x: number; y: number; pw: number; mons: Monitor[]; glow: number[] }, message: Set<number> | null, cols: number): ToneKey | null {
  const { x, y, pw } = ctx;
  if (message?.has(j * cols + i)) return "message";
  if (Math.hypot(x - ANTENNA.x, y - (ANTENNA.top - 2)) < Math.max(4, pw * 0.6)) return "cyan";
  const ri = ROOM_GEOM.findIndex((g) => x >= g.x - pw * 0.25 && x < g.x + g.w + pw * 0.25 && y >= g.y && y < g.y + g.h);
  if (ri >= 0) return roomTone(ri, f, ctx);
  return buildingTone(x, y, pw) ?? skyTone(i, j, y, pw, f.stars);
}

/** Breathing of idle monitors: 1 → 0.55 → 1 over 2.4 s. */
const cyanAlpha = (f: SchoolFrame): number => (f.isReduced ? 1 : 0.775 + 0.225 * Math.cos((2 * Math.PI * f.now) / 2400));

/** Paints the classified cells. `ctx` is already scaled by the device pixel ratio. */
export function paintSchool(ctx: CanvasRenderingContext2D, f: SchoolFrame): void {
  const cells = classify(f);
  ctx.clearRect(0, 0, f.width, f.height);
  TONES.forEach((tone, t) => {
    const list = cells[t];
    if (list.length === 0) return;
    const r = tone.r * f.pitch;
    ctx.globalAlpha = tone.key === "cyan" ? cyanAlpha(f) : 1;
    ctx.fillStyle = tone.color;
    ctx.beginPath();
    for (let k = 0; k < list.length; k += 2) {
      if (tone.square) ctx.rect(list[k] - r, list[k + 1] - r, r * 2, r * 2);
      else {
        ctx.moveTo(list[k] + r, list[k + 1]);
        ctx.arc(list[k], list[k + 1], r, 0, Math.PI * 2);
      }
    }
    ctx.fill();
    if (GLOW_TONES.has(tone.key)) paintGlow(ctx, list, f.pitch);
  });
  ctx.globalAlpha = 1;
}

/** A soft halo around lit LEDs: one wide, faint pass in additive mode (no per-dot shadowBlur, too costly). */
function paintGlow(ctx: CanvasRenderingContext2D, list: number[], pitch: number): void {
  const previous = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 0.1;
  ctx.fillStyle = "#8fd8ff";
  ctx.beginPath();
  const r = pitch * 0.9;
  for (let k = 0; k < list.length; k += 2) {
    ctx.moveTo(list[k] + r, list[k + 1]);
    ctx.arc(list[k], list[k + 1], r, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.globalCompositeOperation = previous;
}

/** Whether frames keep changing on their own (breathing, tube collapse, boot), so the loop must repaint. */
export function isAnimating(f: Pick<SchoolFrame, "rooms" | "now" | "dyingSince" | "bootElapsed" | "isReduced">): boolean {
  if (f.bootElapsed !== null && f.bootElapsed < BOOT_MS + 100) return true;
  for (const since of f.dyingSince.values()) if (f.now - since < DYING_MS + 40) return true;
  if (f.isReduced) return false;
  return f.rooms.some((room) => room.pcs.some((pc) => pc.isOn));
}
