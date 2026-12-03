// COPY of website/lib/oled/mascot.ts (owner: website) — change it there first.
// The mascot, copied pixel for pixel from the prototype (ragnarok-site.html, from controller-3d-front.html).
// It lives in the left 32×32 px of the OLED and never goes past x = 31 (MASCOT.md).
// It is calm and kind: there is NO sad or angry face, and none must ever be added.
// Rhythms (MASCOT.md): bob every 450 ms, blink 130 ms every 3.6 s, antenna 600/600 ms,
// working eyes dart every 250 ms, one more Z every 500 ms. Face changes are instant (1-bit screen).
/** The five moods (COPY of website/lib/types.ts Mood). There is deliberately no sad or angry mood. */
export type Mood = "sleep" | "awake" | "look" | "work" | "happy";
import type { PixelBuffer } from "@/lib/client/oled/buffer";

const Z_GLYPH = ["1111", "0010", "0100", "1111"];

/** With reduced motion the clock is frozen here: no bob, blink or drifting Zzz; mood changes still show. */
export const STILL_CLOCK = 1000;

function drawBody(o: PixelBuffer, y0: number): void {
  o.fill([5, y0, 22, 22]);
  o.fill([4, y0 + 1, 24, 20]);
  o.fill([3, y0 + 2, 26, 18]);
}

function drawAntenna(o: PixelBuffer, y0: number, isLit: boolean): void {
  o.fill([15, y0 - 3, 2, 3]);
  const tip = [14, y0 - 6, 4, 3] as const;
  if (isLit) o.fill(tip);
  else o.frame(tip);
}

function drawCaret(o: PixelBuffer, x: number, y: number): void {
  const points: ReadonlyArray<readonly [number, number]> = [[0, 0], [1, -1], [2, -2], [3, -1], [4, 0]];
  points.forEach(([dx, dy]) => {
    o.set(x + dx, y + dy, 0);
    o.set(x + dx, y + dy + 1, 0);
  });
}

function drawEyes(o: PixelBuffer, y0: number, mood: Mood, now: number): void {
  const ey = y0 + 6;
  if (mood === "sleep") {
    o.fill([8, ey + 3, 5, 1], 0);
    o.fill([19, ey + 3, 5, 1], 0);
    return;
  }
  if (mood === "happy") {
    drawCaret(o, 8, ey + 4);
    drawCaret(o, 19, ey + 4);
    return;
  }
  const workLook = Math.floor(now / 250) % 2 ? 2 : -1;
  const look = mood === "look" ? 2 : mood === "work" ? workLook : 0;
  const isBlinking = mood === "awake" && now % 3600 < 130;
  const h = isBlinking ? 1 : 6;
  const dy = isBlinking ? 3 : 0;
  o.fill([9 + look, ey + dy, 4, h], 0);
  o.fill([19 + look, ey + dy, 4, h], 0);
}

function drawMouth(o: PixelBuffer, y0: number, mood: Mood): void {
  const my = y0 + 15;
  if (mood === "happy") {
    o.fill([11, my - 1, 10, 1], 0);
    o.fill([12, my, 8, 1], 0);
    o.fill([13, my + 1, 6, 1], 0);
    return;
  }
  if (mood === "sleep") {
    o.fill([14, my, 4, 1], 0);
    return;
  }
  if (mood === "work") {
    o.fill([14, my - 1, 4, 3], 0);
    return;
  }
  o.fill([12, my, 8, 1], 0);
  o.set(11, my - 1, 0);
  o.set(20, my - 1, 0);
}

function drawZzz(o: PixelBuffer, now: number): void {
  const count = Math.floor(now / 500) % 4;
  const spots: ReadonlyArray<readonly [number, number]> = [[19, 3], [24, 1], [28, 0]];
  spots.slice(0, count).forEach(([x, y]) =>
    Z_GLYPH.forEach((row, r) => {
      [...row].forEach((bit, c) => {
        if (bit === "1") o.set(x + c, y + r);
      });
    }),
  );
}

/**
 * Draws the mascot at the buffer's top-left 32×32.
 * `isLit`: the antenna doubles as a power light (blinks when something is on, hollow when off).
 */
export function drawMascot(o: PixelBuffer, mood: Mood, now: number, isLit: boolean): void {
  const y0 = 7 + (mood === "sleep" ? 0 : Math.floor(now / 450) % 2);
  drawBody(o, y0);
  drawAntenna(o, y0, isLit && Math.floor(now / 600) % 2 === 0);
  drawEyes(o, y0, mood, now);
  drawMouth(o, y0, mood);
  if (mood === "sleep") drawZzz(o, now);
}

export const MOODS: ReadonlyArray<{ readonly mood: Mood; readonly label: string }> = [
  { mood: "sleep", label: "Endormie" },
  { mood: "awake", label: "Éveillée" },
  { mood: "look", label: "Attentive" },
  { mood: "work", label: "Au travail" },
  { mood: "happy", label: "Contente" },
];
