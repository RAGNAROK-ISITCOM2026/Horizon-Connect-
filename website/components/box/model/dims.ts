// Dimensions of the box, in millimetres, ported unchanged from controller-3d-front.html.
// They come from typical module sizes, NOT from measuring real parts (the site says so in its honesty note).
// Case frame: y = height (0 = back against the wall, up = out of the lid), z = depth (front edge = +z).

export const CASE = {
  W: 70, D: 52, R: 4, T: 2, FLOOR: 2, WALL_H: 28, LID: 2, BEVEL: 0.6,
  /** Underside of the lid (FLOOR + WALL_H). */
  TOP: 30,
} as const;

/** Two keyhole slots in the case back hang it on two wall screws. */
export const KEYHOLE = { r: 3.5, slot: 1.1, len: 6, xs: [-(CASE.W / 2 - 14), CASE.W / 2 - 14], z: -CASE.D / 4 } as const;

export const PITCH = 2.54;
export const PIN = 0.64;
export const HDR = { body: 2.5, pin: 6 } as const;

/** 30-pin ESP32 DevKit (WROOM-32), USB-C lip against the left wall. y = PCB underside height. */
export const ESP = { L: 51.5, W: 28, T: 1.6, rowZ: 12.7, pins: 15, y: 12, x: -CASE.W / 2 + CASE.T + 0.8 + 51.5 / 2 } as const;

export const USB = { w: 8.94, h: 3.26, len: 7.35 } as const;
export const USB_Y = ESP.y + ESP.T + USB.h / 2;
export const USB_Z = 0;
/** 0.8 mm clearance round the plug. */
export const USB_MOUTH = { w: USB.w + 1.6, h: USB.h + 1.6 } as const;

/** 12 mm active buzzer under the lid, front-right of the knob, behind a sound grille. */
export const BUZZER = { r: 6, h: 9.5, x: 24, z: 17 } as const;

const OLED_PCB = [38, 1.2, 12] as const;
const OLED_GLASS = [30, 1.4, 11.5] as const;
/** 0.91" SSD1306: the glass sits against the lid window. `active` is the lit 128×32 area (4:1). */
export const OLED = {
  x: -10, glassX: 3, pcb: OLED_PCB, glass: OLED_GLASS, active: [22.4, 5.6] as const,
  y: CASE.TOP - OLED_PCB[1] - OLED_GLASS[1],
  winX: -10 + 3,
} as const;

/** EC11 encoder on a KY-040 board, built in a panel frame (y = 0 is the lid underside, +y out of the lid). */
export const ENC = { boardZ: 2, encZ: -2, pcb: [19, 1.6, 32] as const, bodyH: 6.5, bushR: 3.5, bushH: 5 } as const;

/** Mushroom knob: Ø21 cap on a Ø12 neck that hides the panel nut. */
export const KNOB = { cap: 10.5, neck: 6, capY: 3.2, h: 8.5, fillet: 1.6, base: CASE.LID + 1, x: 19, z: 0, top: CASE.LID + 1 + 8.5 } as const;

/** EC11: 20 detents per turn (18° each). */
export const STEP = (Math.PI * 2) / 20;
/** Real travel is ~0.5 mm; must stay under the 1 mm lid gap. */
export const PRESS_DEPTH = 0.8;

/** Exploded view: how far each part moves along the wall normal (verified offsets from the prototype). */
export const EXPLODE_OFFSET = {
  base: 0, esp: 16, enc: 38, oled: 44, buzzer: 52, lid: 66, nut: 78, knob: 90,
} as const;

export type PartKey = keyof typeof EXPLODE_OFFSET;

/** The exploded view pulls the stack this far toward the viewer; the camera follows by the same amount. */
export const EXPLODE_SHIFT_Z = 44;
