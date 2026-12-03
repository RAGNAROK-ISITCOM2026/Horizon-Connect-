// The box's pixel mascot, drawn on the window's OLED panel.
// OWNER: website/lib/oled/mascot.ts (copied pixel for pixel from the box). This is a COPY of the mobile
// app's mobile/src/ui/mascotPixels.ts, in plain JS because this window has no bundler; change the
// drawing in the owner first, then in both copies.
// The mascot is calm and kind: there is NO sad or angry face, and none must ever be added (MASCOT.md).
// Rhythms: bob every 450 ms, blink 130 ms every 3.6 s, antenna 600/600 ms, working eyes dart every 250 ms.
'use strict';

const MASCOT_SIZE = 32;
const Z_GLYPH = ['1111', '0010', '0100', '1111'];

function makeGrid() {
  const px = new Uint8Array(MASCOT_SIZE * MASCOT_SIZE);
  const set = (x, y, value = 1) => {
    if (x >= 0 && y >= 0 && x < MASCOT_SIZE && y < MASCOT_SIZE) px[y * MASCOT_SIZE + x] = value;
  };
  const fill = ([x, y, w, h], value = 1) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, value);
  };
  const frame = ([x, y, w, h]) => {
    fill([x, y, w, 1]);
    fill([x, y + h - 1, w, 1]);
    fill([x, y, 1, h]);
    fill([x + w - 1, y, 1, h]);
  };
  return { px, set, fill, frame };
}

function drawCaret(o, x, y) {
  for (const [dx, dy] of [[0, 0], [1, -1], [2, -2], [3, -1], [4, 0]]) {
    o.set(x + dx, y + dy, 0);
    o.set(x + dx, y + dy + 1, 0);
  }
}

function drawEyes(o, y0, mood, now) {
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

function drawMouth(o, y0, mood) {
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

function drawZzz(o, now) {
  const count = Math.floor(now / 500) % 4;
  for (const [x, y] of [[19, 3], [24, 1], [28, 0]].slice(0, count)) {
    Z_GLYPH.forEach((row, r) => [...row].forEach((bit, c) => bit === '1' && o.set(x + c, y + r)));
  }
}

/** Lit pixels of the mascot at time `now` (ms). `isLit`: the antenna blinks as a power light. */
function mascotPixels(mood, now, isLit) {
  const o = makeGrid();
  const y0 = 7 + (mood === 'sleep' ? 0 : Math.floor(now / 450) % 2);
  o.fill([5, y0, 22, 22]);
  o.fill([4, y0 + 1, 24, 20]);
  o.fill([3, y0 + 2, 26, 18]);
  o.fill([15, y0 - 3, 2, 3]);
  const tip = [14, y0 - 6, 4, 3];
  if (isLit && Math.floor(now / 600) % 2 === 0) o.fill(tip);
  else o.frame(tip);
  drawEyes(o, y0, mood, now);
  drawMouth(o, y0, mood);
  if (mood === 'sleep') drawZzz(o, now);
  return o.px;
}

/** Draws the mascot on a 32×32-pixel canvas (scaled up by CSS with crisp pixels). */
function drawMascot(canvas, mood, now, isLit) {
  const context = canvas.getContext('2d');
  const px = mascotPixels(mood, now, isLit);
  context.clearRect(0, 0, MASCOT_SIZE, MASCOT_SIZE);
  context.fillStyle = getComputedStyle(canvas).color;
  for (let y = 0; y < MASCOT_SIZE; y++) {
    for (let x = 0; x < MASCOT_SIZE; x++) {
      if (px[y * MASCOT_SIZE + x]) context.fillRect(x, y, 1, 1);
    }
  }
}
