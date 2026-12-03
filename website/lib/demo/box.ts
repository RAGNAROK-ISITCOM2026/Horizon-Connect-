// What the live Lab B box shows: mood (MASCOT.md priority order), screen and its spoken version.
import type { DemoState, Mood } from "@/lib/types";
import type { PixelBuffer } from "@/lib/oled/buffer";
import { BOX_ROOM, countOn } from "@/lib/demo/rooms";
import { drawMascot } from "@/lib/oled/mascot";
import { drawBusyScreen, drawMenuScreen, drawToastScreen, MENU_SPOKEN, spokenStatus, spokenToast, statusFor } from "@/lib/oled/screens";

/** The mascot "looks" at the menu for this long after any turn or press. */
const LOOK_MS = 1500;

/** 1. action running → work; 2. message → its mood; 3. knob used recently → look; 4. awake if on, else asleep. */
export function boxMood(state: DemoState, now: number): Mood {
  const { box } = state;
  if (box.busy) return "work";
  if (box.toast) return box.toast.mood;
  if (now - box.lastInput < LOOK_MS) return "look";
  return countOn(state.rooms[BOX_ROOM].pcs) > 0 ? "awake" : "sleep";
}

/**
 * Draws the live box screen into `o`. `clock` is the animation clock (STILL_CLOCK with reduced motion);
 * `now` is the real performance.now() used for progress and the look timer.
 */
export function drawBoxScreen(o: PixelBuffer, state: DemoState, now: number, clock: number): void {
  const room = state.rooms[BOX_ROOM];
  const isAnyOn = countOn(room.pcs) > 0;
  o.clear();
  drawMascot(o, boxMood(state, now), clock, isAnyOn);
  const { busy, toast, sel } = state.box;
  if (busy) drawBusyScreen(o, busy.label, Math.min(1, (now - busy.start) / busy.dur));
  else if (toast) drawToastScreen(o, toast.lines);
  else drawMenuScreen(o, statusFor(room), isAnyOn, sel);
}

/** The screen in plain French for the visually hidden aria-live region. Changes only on real state changes. */
export function boxSpeech(state: DemoState): string {
  const room = state.rooms[BOX_ROOM];
  const { busy, toast, sel } = state.box;
  const prefix = `Écran de la boîte du ${room.name} : `;
  if (busy) return `${prefix}${busy.action === "close" ? "extinction en cours" : "ouverture en cours"}.`;
  if (toast) return `${prefix}${spokenToast(toast.lines)}.`;
  return `${prefix}${spokenStatus(room)}. Choix : ${MENU_SPOKEN[sel]}.`;
}

/** Knob rotation in degrees: 20 detents per turn. */
export const knobDegrees = (steps: number): number => steps * 18;
