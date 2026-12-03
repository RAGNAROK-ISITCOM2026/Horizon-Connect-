// The opening story: a scripted evening driven by scroll progress p ∈ [0, 1], adapted from the prototype's
// timeline (ragnarok-site.html, `P`). It never touches the shared store: the story always starts at 22:00.
import type { Camera, Mood, Room } from "@/lib/types";
import type { PixelBuffer } from "@/lib/oled/buffer";
import { countOn, initialRooms, offPc } from "@/lib/demo/rooms";
import { drawMascot } from "@/lib/oled/mascot";
import { drawBusyScreen, drawMenuScreen, drawToastScreen, OLED_TEXT, statusFor } from "@/lib/oled/screens";
import { DEFAULT_CAMERA, LAB_B_CAMERA } from "@/lib/school/geometry";

/** Timeline marks. Ranges are [start, end] of p. */
export const P = {
  intro: [0, 0.08],
  zoomIn: [0.08, 0.2],
  boxIn: [0.32, 0.37],
  recede: [0.32, 0.4],
  turn: 0.525,
  press: 0.58,
  closeStart: 0.645,
  closeEnd: 0.77,
  boxOut: [0.78, 0.83],
  zoomOut: [0.86, 0.95],
} as const;

/** The seven captions (rail dots), each shown over its p range. Step index is 0-based. */
export const STORY_STEPS: ReadonlyArray<readonly [number, number]> = [
  [0.08, 0.2], [0.2, 0.32], [0.32, 0.48], [0.48, 0.62], [0.62, 0.78], [0.78, 0.86], [0.86, 1.0001],
];

/** Labo B monitors 0..3 are on at 22:00. */
export const LAB_B_ON = 4;
/** Monitor j of Labo B goes out at this p, one after the other during the closing. */
export const offAt = (j: number): number => P.closeStart + ((j + 1) / LAB_B_ON) * (P.closeEnd - P.closeStart);

export const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
/** Smoothstep of v between a and b. */
export const smooth = (a: number, b: number, v: number): number => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

const STORY_BASE = initialRooms();

/** The school at progress p: only Labo B changes, its four monitors going out one by one. */
export function storyRoomsAt(p: number): Room[] {
  return STORY_BASE.map((room, i) =>
    i !== 1 ? room : { ...room, pcs: room.pcs.map((pc, j) => (j < LAB_B_ON && p >= offAt(j) ? offPc() : pc)) },
  );
}

/** -1 before the first caption, else the 0-based caption index. */
export function storyStepAt(p: number): number {
  return STORY_STEPS.findIndex(([a, b]) => p >= a && p < b);
}

/** Camera: dives into Labo B, stays during the box sequence, pulls back out for the result. */
export function storyCameraAt(p: number): Camera {
  const dive = smooth(P.zoomIn[0], P.zoomIn[1], p) * (1 - smooth(P.zoomOut[0], P.zoomOut[1], p));
  return {
    x: lerp(DEFAULT_CAMERA.x, LAB_B_CAMERA.x, dive),
    y: lerp(DEFAULT_CAMERA.y, LAB_B_CAMERA.y, dive),
    zoom: lerp(DEFAULT_CAMERA.zoom, LAB_B_CAMERA.zoom, dive),
  };
}

/** Stars come out as the windows go dark (0 → 1 over the closing and the pull-back). */
export const storyStarsAt = (p: number): number => smooth(P.closeStart, P.zoomOut[1], p);

/** Knob detents turned at p: one detent at P.turn (FERMER LIBRES selected). */
export const storyKnobSteps = (p: number): number => (p >= P.turn ? 1 : 0);

/** 0 → 1 → 0 ring after the press, for the red press ring (P.press to P.press + 0.03). */
export const storyPressRing = (p: number): number => (p >= P.press && p < P.press + 0.03 ? (p - P.press) / 0.03 : 0);

/** Draws the story's box screen at p; returns the mood drawn. `clock` = animation clock (STILL_CLOCK if reduced). */
export function drawStoryScreen(o: PixelBuffer, p: number, clock: number): Mood {
  const labB = storyRoomsAt(p)[1];
  o.clear();
  let mood: Mood;
  if (p >= P.closeEnd) {
    mood = "sleep";
    drawToastScreen(o, OLED_TEXT.closed);
  } else if (p >= P.press) {
    mood = "work";
    drawBusyScreen(o, OLED_TEXT.closing(LAB_B_ON), clamp01((p - P.closeStart) / (P.closeEnd - P.closeStart)));
  } else {
    mood = p >= P.turn - 0.012 ? "look" : "awake";
    drawMenuScreen(o, statusFor(labB), countOn(labB.pcs) > 0, p >= P.turn ? 0 : 1);
  }
  drawMascot(o, mood, clock, countOn(labB.pcs) > 0);
  return mood;
}

/** Spoken version of the story screen at p (for the aria-live mirror). */
export function storySpeech(p: number): string {
  if (p >= P.closeEnd) return "Écran de la boîte du Labo B : salle éteinte, bonne nuit.";
  if (p >= P.press) return "Écran de la boîte du Labo B : extinction de 4 PC en cours.";
  return `Écran de la boîte du Labo B : 4 PC libres. Choix : ${p >= P.turn ? "Fermer libres" : "Ouvrir salle"}.`;
}
