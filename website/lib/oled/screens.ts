// The box's screens (same layout as the controller firmware): mascot on x 0–31, text from x 36.
// Text width is 92 px = 15 characters at 6 px; the status line stops at 14 characters because of the
// "something is on" square at x 122, and a menu item holds 14 characters after its ">" marker.
// Every string below was counted against those limits; check any new one the same way.
import type { Mood, Room } from "@/lib/types";
import type { PixelBuffer } from "@/lib/oled/buffer";
import { countIdle, countOn } from "@/lib/demo/rooms";

export const OLED_W = 128;
export const OLED_H = 32;
export const TEXT_X = 36;
export const TEXT_W = 92;

/** Menu items (≤ 14 characters each). */
export const MENU = ["FERMER LIBRES", "OUVRIR SALLE"] as const;
/** The menu items in plain French, for screen readers and site copy. */
export const MENU_SPOKEN = ["Fermer libres", "Ouvrir salle"] as const;

/** Every message the box can show (≤ 15 characters per line). */
export const OLED_TEXT = {
  closing: (n: number): string => `EXTINCTION ${n} PC`,
  opening: "OUVERTURE",
  closed: ["SALLE ETEINTE", "BONNE NUIT"],
  opened: ["SALLE ALLUMEE", "BONJOUR !"],
  warned: ["USAGER PREVENU", "ARRET DANS 5 MN"],
  nothing: ["RIEN A ETEINDRE"],
  alreadyOn: ["DEJA ALLUMEE"],
} as const;

/** The messages in plain French for screen readers: the OLED font has no accents ("ETEINTE", "5 MN"). */
const TOAST_SPOKEN = new Map<readonly string[], string>([
  [OLED_TEXT.closed, "salle éteinte, bonne nuit"],
  [OLED_TEXT.opened, "salle allumée, bonjour"],
  [OLED_TEXT.warned, "usager prévenu, arrêt dans 5 minutes"],
  [OLED_TEXT.nothing, "rien à éteindre"],
  [OLED_TEXT.alreadyOn, "déjà allumée"],
]);

export const spokenToast = (lines: readonly string[]): string => TOAST_SPOKEN.get(lines) ?? lines.join(" ").toLowerCase();

/** Status line, ≤ 14 characters: "LAB B 4 LIBRES" · "LAB B 2 ACTIFS" · "LAB B ETEINT". "Libres" = on, nobody in front. */
export function statusFor(room: Room): string {
  const on = countOn(room.pcs);
  const idle = countIdle(room.pcs);
  if (on === 0) return `${room.oledName} ETEINT`;
  if (idle > 0) return `${room.oledName} ${idle} ${idle > 1 ? "LIBRES" : "LIBRE"}`;
  return `${room.oledName} ${on} ${on > 1 ? "ACTIFS" : "ACTIF"}`;
}

/** Status line in plain French for screen readers: "Labo B : 4 PC libres". */
export function spokenStatus(room: Room): string {
  const on = countOn(room.pcs);
  const idle = countIdle(room.pcs);
  if (on === 0) return `${room.name}, tout est éteint`;
  if (idle > 0) return `${room.name}, ${idle} PC ${idle > 1 ? "libres" : "libre"}`;
  return `${room.name}, ${on} PC ${on > 1 ? "actifs" : "actif"}`;
}

export function drawMenuScreen(o: PixelBuffer, status: string, isAnyOn: boolean, sel: number): void {
  o.text(TEXT_X, 1, status);
  if (isAnyOn) o.fill([122, 2, 5, 5]);
  else o.frame([122, 2, 5, 5]);
  for (let x = TEXT_X; x < OLED_W; x += 2) o.set(x, 10);
  MENU.forEach((label, i) => {
    const top = 11 + i * 10;
    const isSelected = i === sel;
    if (isSelected) o.fill([TEXT_X, top, TEXT_W, 10]);
    o.text(TEXT_X + 2, top + 2, (isSelected ? ">" : " ") + label, isSelected ? 0 : 1);
  });
}

export function drawBusyScreen(o: PixelBuffer, label: string, progress: number): void {
  o.text(TEXT_X, 1, label);
  o.frame([TEXT_X, 13, TEXT_W - 2, 7]);
  o.fill([TEXT_X + 2, 15, Math.round((TEXT_W - 6) * progress), 3]);
  o.text(TEXT_X, 24, `${Math.round(progress * 100)}%`);
}

export function drawToastScreen(o: PixelBuffer, lines: readonly string[]): void {
  const top = lines.length === 1 ? 12 : 6;
  lines.forEach((line, i) => o.text(TEXT_X + Math.floor((TEXT_W - line.length * 6 + 1) / 2), top + i * 11, line));
}

export type GalleryKey = "menu" | "closing" | "closed" | "opened" | "warned" | "nothing";

/**
 * The six still screens of the gallery ("Six écrans, une mascotte"). Draws the text side into `o`
 * and returns the mood to draw beside it. The menu uses Labo B at 22:00 ("LAB B 4 LIBRES").
 */
export function drawGalleryScreen(o: PixelBuffer, key: GalleryKey, labB: Room): Mood {
  switch (key) {
    case "menu":
      drawMenuScreen(o, statusFor(labB), true, 0);
      return "awake";
    case "closing":
      drawBusyScreen(o, OLED_TEXT.closing(4), 0.6);
      return "work";
    case "closed":
      drawToastScreen(o, OLED_TEXT.closed);
      return "sleep";
    case "opened":
      drawToastScreen(o, OLED_TEXT.opened);
      return "happy";
    case "warned":
      drawToastScreen(o, OLED_TEXT.warned);
      return "look";
    case "nothing":
      drawToastScreen(o, OLED_TEXT.nothing);
      return "look";
  }
}
