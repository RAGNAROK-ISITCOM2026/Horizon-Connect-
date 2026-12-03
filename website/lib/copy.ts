// French formatting and the sentences that depend on demo state. Section copy that never changes
// lives in each section; only text computed from the demo is here, so every section words it the same.
import type { Room } from "@/lib/types";
import { countIdle, countOn, isSafeToClose, kwhFor, needsWarning } from "@/lib/demo/rooms";

/** U+00A0, between a number and its unit ("2,2 kWh", "60 W", "9 h"). */
export const NBSP = " ";
/** U+202F, before ; ! ? : and inside « ». */
export const NNBSP = " ";

/** "3,2" (decimal comma, one decimal, trailing ",0" dropped: "2"). */
export const formatKwh = (kwh: number): string => kwh.toFixed(1).replace(/\.0$/, "").replace(".", ",");

/** "≈ 3,2 kWh" — every energy figure is an estimate and always carries ≈. */
export const approxKwh = (kwh: number): string => `≈${NBSP}${formatKwh(kwh)}${NBSP}kWh`;

/** "4 PC" — PC is invariable in French. */
export const pcCount = (n: number): string => `${n}${NBSP}PC`;

/** French agreement: 0 and 1 are singular. */
export const agree = (n: number, singular: string, plural: string): string => (n > 1 ? plural : singular);

/** "2 h" / "40 min". */
export const sinceText = (minutes: number): string =>
  minutes >= 60 ? `${Math.round(minutes / 60)}${NBSP}h` : `${minutes}${NBSP}min`;

/** Demo speed: one real second is one minute of the warning. "4:59". */
export function formatCountdown(ms: number): string {
  const seconds = Math.max(0, Math.ceil((ms * 60) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

const NUMBER_WORDS = [
  "aucun", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix",
  "onze", "douze", "treize", "quatorze", "quinze", "seize", "dix-sept", "dix-huit",
];
export const numberWord = (n: number): string => NUMBER_WORDS[n] ?? String(n);
const capitalise = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** Hero headline, second sentence: "Sept ordinateurs sont encore allumés." */
export function headlineCount(on: number): string {
  if (on === 0) return "Tous les ordinateurs sont éteints.";
  if (on === 1) return "Un ordinateur est encore allumé.";
  return `${capitalise(numberWord(on))} ordinateurs sont encore allumés.`;
}

/** Dashboard room line: "Tout éteint" · "1 allumé, en cours d'utilisation" · "4 inactifs". */
export function roomSummary(room: Room): string {
  const on = countOn(room.pcs);
  const idle = countIdle(room.pcs);
  if (on === 0) return "Tout éteint";
  if (idle > 0) return `${idle} ${agree(idle, "inactif", "inactifs")}`;
  const isJob = room.pcs.some((pc) => pc.job);
  return `${on} ${agree(on, "allumé", "allumés")}, ${isJob ? "tâche en cours" : "en cours d'utilisation"}`;
}

/** Accessible label for a room on the dashboard map: what a click on it would do. */
export function mapLabel(room: Room): string {
  const summary = `${room.name}${NNBSP}: ${roomSummary(room).toLowerCase()}`;
  const safe = room.pcs.filter(isSafeToClose).length;
  if (safe > 0) return `${summary}. Éteindre ${pcCount(safe)}`;
  if (room.pcs.some(needsWarning)) return `${summary}. Prévenir l'utilisateur`;
  return summary;
}

/** "L'école la nuit : 7 PC allumés, 6 inactifs." */
export function schoolLabel(rooms: readonly Room[]): string {
  const pcs = rooms.flatMap((room) => [...room.pcs]);
  const on = countOn(pcs);
  const idle = countIdle(pcs);
  return `L'école la nuit${NNBSP}: ${pcCount(on)} ${agree(on, "allumé", "allumés")}, ${idle} ${agree(idle, "inactif", "inactifs")}.`;
}

/** "Il est de nouveau 22 h : les sept PC sont allumés." or the live count. */
export function dashboardNow(rooms: readonly Room[], hasChanged: boolean): string {
  if (!hasChanged) return `Il est de nouveau 22${NBSP}h${NNBSP}: les sept PC sont allumés.`;
  const on = countOn(rooms.flatMap((room) => [...room.pcs]));
  if (on === 0) return "En ce moment, tout est éteint.";
  return `En ce moment, ${pcCount(on)} ${agree(on, "est allumé", "sont allumés")}.`;
}

/** "6 PC inactifs × 60 W × 9 h ≈ 3,2 kWh" (agent section, live line). */
export function energyLine(idle: number): string {
  return `${pcCount(idle)} ${agree(idle, "inactif", "inactifs")} × 60${NBSP}W × 9${NBSP}h ${approxKwh(kwhFor(idle))}`;
}
