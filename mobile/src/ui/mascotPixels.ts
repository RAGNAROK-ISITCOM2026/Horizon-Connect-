// The box's pixel mascot as a 32×32 grid of lit pixels.
// OWNER: website/lib/oled/mascot.ts (itself copied pixel for pixel from the box prototype). This is a COPY,
// approved by the maintainer, trimmed to a plain array; change the drawing there first, then here.
// The mascot is calm and kind: there is NO sad or angry face, and none must ever be added (MASCOT.md).
// Rhythms: bob every 450 ms, blink 130 ms every 3.6 s, antenna 600/600 ms, working eyes dart every 250 ms.

export type Mood = 'sleep' | 'awake' | 'look' | 'work' | 'happy';

export const MASCOT_SIZE = 32;

type Rect = readonly [x: number, y: number, w: number, h: number];

class Grid {
  readonly px = new Uint8Array(MASCOT_SIZE * MASCOT_SIZE);

  set(x: number, y: number, value = 1): void {
    if (x >= 0 && y >= 0 && x < MASCOT_SIZE && y < MASCOT_SIZE) this.px[y * MASCOT_SIZE + x] = value;
  }

  fill([x, y, w, h]: Rect, value = 1): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, value);
  }

  frame([x, y, w, h]: Rect): void {
    this.fill([x, y, w, 1]);
    this.fill([x, y + h - 1, w, 1]);
    this.fill([x, y, 1, h]);
    this.fill([x + w - 1, y, 1, h]);
  }
}

const Z_GLYPH = ['1111', '0010', '0100', '1111'];

function drawCaret(o: Grid, x: number, y: number): void {
  const points: ReadonlyArray<readonly [number, number]> = [[0, 0], [1, -1], [2, -2], [3, -1], [4, 0]];
  points.forEach(([dx, dy]) => {
    o.set(x + dx, y + dy, 0);
    o.set(x + dx, y + dy + 1, 0);
  });
}

function drawEyes(o: Grid, y0: number, mood: Mood, now: number): void {
  const ey = y0 + 6;
  if (mood === 'sleep') {
    o.fill([8, ey + 3, 5, 1], 0);
    o.fill([19, ey + 3, 5, 1], 0);
    return;
  }
  if (mood === 'happy') {
    drawCaret(o, 8, ey + 4);
    drawCaret(o, 19, ey + 4);
    return;
  }
  const workLook = Math.floor(now / 250) % 2 ? 2 : -1;
  const look = mood === 'look' ? 2 : mood === 'work' ? workLook : 0;
  const isBlinking = mood === 'awake' && now % 3600 < 130;
  const h = isBlinking ? 1 : 6;
  const dy = isBlinking ? 3 : 0;
  o.fill([9 + look, ey + dy, 4, h], 0);
  o.fill([19 + look, ey + dy, 4, h], 0);
}

function drawMouth(o: Grid, y0: number, mood: Mood): void {
  const my = y0 + 15;
  if (mood === 'happy') {
    o.fill([11, my - 1, 10, 1], 0);
    o.fill([12, my, 8, 1], 0);
    o.fill([13, my + 1, 6, 1], 0);
    return;
  }
  if (mood === 'sleep') return o.fill([14, my, 4, 1], 0);
  if (mood === 'work') return o.fill([14, my - 1, 4, 3], 0);
  o.fill([12, my, 8, 1], 0);
  o.set(11, my - 1, 0);
  o.set(20, my - 1, 0);
}

function drawZzz(o: Grid, now: number): void {
  const count = Math.floor(now / 500) % 4;
  const spots: ReadonlyArray<readonly [number, number]> = [[19, 3], [24, 1], [28, 0]];
  spots.slice(0, count).forEach(([x, y]) =>
    Z_GLYPH.forEach((row, r) => [...row].forEach((bit, c) => bit === '1' && o.set(x + c, y + r))),
  );
}

/** Lit pixels of the mascot at time `now` (ms). `isLit`: the antenna blinks as a power light. */
export function mascotPixels(mood: Mood, now: number, isLit: boolean): Uint8Array {
  const o = new Grid();
  const y0 = 7 + (mood === 'sleep' ? 0 : Math.floor(now / 450) % 2);
  o.fill([5, y0, 22, 22]);
  o.fill([4, y0 + 1, 24, 20]);
  o.fill([3, y0 + 2, 26, 18]);
  o.fill([15, y0 - 3, 2, 3]);
  const tip = [14, y0 - 6, 4, 3] as const;
  if (isLit && Math.floor(now / 600) % 2 === 0) o.fill(tip);
  else o.frame(tip);
  drawEyes(o, y0, mood, now);
  drawMouth(o, y0, mood);
  if (mood === 'sleep') drawZzz(o, now);
  return o.px;
}

/** Horizontal runs of lit pixels, [x, y, length], so a row draws as a few Views instead of 32. */
export function litRuns(px: Uint8Array): Array<readonly [number, number, number]> {
  const runs: Array<readonly [number, number, number]> = [];
  for (let y = 0; y < MASCOT_SIZE; y++) {
    let start = -1;
    for (let x = 0; x <= MASCOT_SIZE; x++) {
      const isOn = x < MASCOT_SIZE && px[y * MASCOT_SIZE + x] === 1;
      if (isOn && start < 0) start = x;
      if (!isOn && start >= 0) {
        runs.push([start, y, x - start]);
        start = -1;
      }
    }
  }
  return runs;
}
