// What the mascot says, the dashboard suggestions and the finale's button and line, computed from the
// demo state. Pure: the store and the sections call these with the state and performance.now().
import type { DemoState, Mood, Room, Suggestion } from "@/lib/types";
import {
  allPcs, BOX_ROOM, countIdle, countOn, countSafe, countToWarn, isIdle, isSafeToClose, kwhFor, needsWarning, savedKwh,
} from "@/lib/demo/rooms";
import { agree, approxKwh, NNBSP, pcCount, sinceText } from "@/lib/copy";

export interface Speech {
  readonly text: string;
  readonly mood: Mood;
}

/** The mascot speaking for the whole school (dashboard bubble). Never sad, never angry. */
export function buddyState(state: DemoState, now: number): Speech {
  if (state.said && now < state.said.until) return state.said;
  if (state.box.busy) return { text: `La boîte du ${state.rooms[BOX_ROOM].name} s'en occupe…`, mood: "work" };
  const pcs = allPcs(state.rooms);
  const idle = countIdle(pcs);
  const on = countOn(pcs);
  if (idle > 0 && pcs.filter(isIdle).every((pc) => pc.isWarned)) {
    return { text: "L'avertissement est parti. J'attends de voir si l'utilisateur répond.", mood: "look" };
  }
  if (idle > 0) {
    const verb = agree(idle, "est inactif", "sont inactifs");
    return { text: `${pcCount(idle)} ${verb} ce soir. Laissés allumés, ça fait ${approxKwh(kwhFor(idle))} d'ici demain matin. Voici ce que je ferais.`, mood: "awake" };
  }
  if (on > 0) {
    return { text: `Tout ce qui était inactif est éteint. ${pcCount(on)} encore ${agree(on, "utile reste allumé", "utiles restent allumés")}.`, mood: "happy" };
  }
  return { text: "Toute l'école dort. Bonne nuit.", mood: "sleep" };
}

function roomSuggestions(room: Room, roomIndex: number): Suggestion[] {
  const out: Suggestion[] = [];
  const safe = room.pcs.filter(isSafeToClose);
  if (safe.length > 0) {
    const since = sinceText(Math.max(...safe.map((pc) => pc.idleMin)));
    const many = safe.length > 1;
    out.push({
      kind: "close", roomIndex, pcIndex: null, rank: 10 - safe.length, warnUntil: 0,
      text: `${room.name}${NNBSP}: ${pcCount(safe.length)} ${many ? "inactifs" : "inactif"} depuis ${since}, personne de connecté.`,
      detail: `${approxKwh(kwhFor(safe.length))} d'ici demain matin ${many ? "s'ils restent allumés" : "s'il reste allumé"} (estimation).`,
      actionLabel: `Éteindre ${pcCount(safe.length)}`,
    });
  }
  room.pcs.forEach((pc, pcIndex) => {
    const base = { roomIndex, pcIndex, warnUntil: pc.warnUntil };
    if (needsWarning(pc)) {
      out.push({ ...base, kind: "warn", rank: 20, actionLabel: "Prévenir l'utilisateur",
        text: `${room.name}${NNBSP}: 1${" "}PC inactif depuis ${sinceText(pc.idleMin)}, mais quelqu'un est encore connecté.`,
        detail: "Prévenez-le d'abord, pour que personne ne perde un travail non enregistré." });
    } else if (pc.isOn && pc.isWarned) {
      out.push({ ...base, kind: "warned", rank: 20, actionLabel: "Le garder allumé",
        text: `${room.name}${NNBSP}: avertissement envoyé. Voici ce que voit l'utilisateur.`,
        detail: "Enregistrez votre travail, ou gardez-le allumé si vous êtes encore là." });
    } else if (pc.isOn && pc.job) {
      out.push({ ...base, kind: "keep", rank: 30, actionLabel: null,
        text: `${room.name}${NNBSP}: 1${" "}PC fait ${pc.job}.`,
        detail: "On le laisse allumé. Ragnarok n'y touche pas." });
    }
  });
  return out;
}

/** Ranked suggestions: what can be shut down now first, then warnings, then what stays on. */
export function suggestionsFor(rooms: readonly Room[]): Suggestion[] {
  return rooms.flatMap(roomSuggestions).sort((a, b) => a.rank - b.rank);
}

/** Shown above the suggestions when nothing idle is left. */
export const NOTHING_LEFT = "Plus rien à éteindre ce soir.";

export interface FinaleView {
  readonly title: string;
  readonly line: string;
  readonly buttonLabel: string;
  /** The finale's button is an action (red) until everything idle is off; then it offers the reset (ghost). */
  readonly isAction: boolean;
  readonly isDisabled: boolean;
  readonly isAsleep: boolean;
  /** 0 → 1 as idle PCs go out: drives the stars (1 − idle / 6). */
  readonly darkness: number;
}

export function finaleView(state: DemoState): FinaleView {
  const pcs = allPcs(state.rooms);
  const idle = countIdle(pcs);
  const on = countOn(pcs);
  const safe = countSafe(pcs);
  const toWarn = countToWarn(pcs);
  const isClosing = state.closingLeft > 0;
  const isWaiting = idle > 0 && safe + toWarn === 0;
  const isAnyoneWarned = pcs.some((pc) => pc.isOn && pc.isWarned);
  let line: string;
  if (isClosing) line = `Extinction des PC que personne n'utilise.${isAnyoneWarned ? " L'utilisateur du Labo A a été prévenu d'abord." : ""}`;
  else if (isWaiting) line = "Un utilisateur a été prévenu. Son PC s'éteint dans 5 minutes s'il n'annule pas (5 secondes ici).";
  else if (idle > 0) line = `${pcCount(idle)} ${agree(idle, "est inactif", "sont inactifs")} en ce moment. Allumés jusqu'au matin, ça fait ${approxKwh(kwhFor(idle))}. C'est une estimation.`;
  else {
    const kept = on > 0 ? `${pcCount(on)} encore ${agree(on, "utile reste allumé", "utiles restent allumés")}.` : "Tous les PC sont éteints.";
    line = `${approxKwh(savedKwh(state.rooms))} non gaspillés ce soir, une estimation. ${kept}`;
  }
  const parts = [safe > 0 ? `Éteindre ${pcCount(safe)}` : "", toWarn > 0 ? `${safe > 0 ? "prévenir" : "Prévenir"} ${toWarn} ${agree(toWarn, "utilisateur", "utilisateurs")}` : ""].filter(Boolean);
  const buttonLabel = isClosing ? "Fermeture en cours…" : isWaiting ? "En attente de l'utilisateur" : parts.join(", ") || "Recommencer la soirée";
  return {
    title: idle > 0 ? "Maintenant, endormez l'école." : "Bonne nuit, l'école.",
    line,
    buttonLabel,
    isAction: idle > 0,
    isDisabled: isClosing || isWaiting,
    isAsleep: idle === 0,
    darkness: Math.min(1, Math.max(0, 1 - idle / 6)),
  };
}
