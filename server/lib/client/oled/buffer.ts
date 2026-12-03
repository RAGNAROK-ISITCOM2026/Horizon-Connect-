// COPY of website/lib/oled/buffer.ts (owner: website) — change it there first.
// A 1-bit pixel buffer (from the prototype's PixelScreen), split from painting so the drawing code is pure
// and the same buffer feeds the 2D canvases and the 3D box's CanvasTexture.
import { GLYPH_ADVANCE, glyphRows } from "@/lib/client/oled/font";

export type Rect = readonly [x: number, y: number, w: number, h: number];

export class PixelBuffer {
  readonly px: Uint8Array;

  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.px = new Uint8Array(w * h);
  }

  clear(): void {
    this.px.fill(0);
  }

  set(x: number, y: number, value = 1): void {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = value;
  }

  fill([x, y, w, h]: Rect, value = 1): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, value);
  }

  frame([x, y, w, h]: Rect, value = 1): void {
    this.fill([x, y, w, 1], value);
    this.fill([x, y + h - 1, w, 1], value);
    this.fill([x, y, 1, h], value);
    this.fill([x + w - 1, y, 1, h], value);
  }

  text(x: number, y: number, str: string, value = 1): void {
    [...str].forEach((ch, n) =>
      glyphRows(ch).forEach((row, r) => {
        [...row].forEach((bit, c) => {
          if (bit === "1") this.set(x + n * GLYPH_ADVANCE + c, y + r, value);
        });
      }),
    );
  }
}

export interface PaintOptions {
  /** Canvas pixels per buffer pixel (integer). */
  readonly scale: number;
  readonly lit: string;
  /** Background; null leaves the canvas transparent. */
  readonly dark: string | null;
  /** Draw the 1px gap grid of a real OLED (only readable from 3 canvas px per pixel up). */
  readonly hasGrid: boolean;
}

/**
 * Paints `buffer` into `ctx` if it differs from `shown` (the copy of what is on the canvas).
 * The screen changes only a few times a second, so most frames repaint nothing. Returns whether it painted.
 */
export function paintIfChanged(
  ctx: CanvasRenderingContext2D,
  buffer: PixelBuffer,
  shown: Uint8Array,
  { scale, lit, dark, hasGrid }: PaintOptions,
): boolean {
  const { px, w, h } = buffer;
  let isSame = shown.length === px.length;
  for (let i = 0; isSame && i < px.length; i++) isSame = px[i] === shown[i];
  if (isSame) return false;
  shown.set(px);
  if (dark) {
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, w * scale, h * scale);
  } else ctx.clearRect(0, 0, w * scale, h * scale);
  ctx.fillStyle = lit;
  const cell = hasGrid && scale >= 3 ? scale - 1 : scale;
  for (let i = 0; i < px.length; i++) if (px[i]) ctx.fillRect((i % w) * scale, ((i / w) | 0) * scale, cell, cell);
  return true;
}
