// The one demo state shared by the live box, the dashboard, the hero headline, the nav LEDs and the finale:
// whatever is switched off somewhere is off everywhere. Exposed to React through useSyncExternalStore
// (lib/demo/useDemo.ts). Logic and wording follow the prototype (ragnarok-site.html).
// Only event handlers call these actions, never a render, so the server never mutates this module.
import type { BoxState, DemoState, Mood, Room } from "@/lib/types";
import {
  BOX_ROOM, countIdle, countOn, FINALE_STEP_MS, freshPc, initialRooms, isSafeToClose, LOG_LINES, mapRoomPcs,
  needsWarning, offPc, patchPc, WARNING_MS, allPcs, kwhFor,
} from "@/lib/demo/rooms";
import { approxKwh, pcCount, agree } from "@/lib/copy";
import { MENU, OLED_TEXT } from "@/lib/oled/screens";
import { playTone, TONES } from "@/lib/sound";

const SAY_MS = 4000;
const TOAST_MS = 1800;
const CLOSE_MS = 2000;
const OPEN_MS = 2600;

const initialBox = (): BoxState => ({ sel: 0, steps: 0, lastInput: -Infinity, pressedAt: -Infinity, busy: null, toast: null });
const FIRST_LOG = "22:00, école fermée. 18 PC surveillés dans 5 salles.";

function freshState(isSoundOn: boolean): DemoState {
  return { rooms: initialRooms(), log: [FIRST_LOG], box: initialBox(), said: null, closingLeft: 0, isSoundOn };
}

/** The server snapshot: a constant 22:00, so the prerendered HTML always matches the first client render. */
export const SERVER_STATE: DemoState = freshState(false);

let state: DemoState = SERVER_STATE;
const listeners = new Set<() => void>();
const warnTimers = new Map<string, ReturnType<typeof setTimeout>>();
let pendingTimers: Array<ReturnType<typeof setTimeout>> = [];

export const getState = (): DemoState => state;
export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
function setState(patch: Partial<DemoState>): void {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}
const now = (): number => performance.now();
/** A timer that resetDemo() can cancel; it forgets itself once fired. */
const later = (fn: () => void, ms: number): void => {
  const id = setTimeout(() => {
    pendingTimers = pendingTimers.filter((t) => t !== id);
    fn();
  }, ms);
  pendingTimers.push(id);
};

function addLog(text: string): void {
  setState({ log: [text, ...state.log].slice(0, LOG_LINES) });
}

function beep(tone: { freq: number; gain: number }): void {
  if (state.isSoundOn && !playTone(tone.freq, tone.gain)) setState({ isSoundOn: false });
}

export function say(text: string, mood: Mood): void {
  const said = { text, mood, until: now() + SAY_MS };
  setState({ said });
  // Clear it so the bubble falls back to the live summary even if nothing else re-renders.
  later(() => { if (state.said === said) setState({ said: null }); }, SAY_MS);
}

function showToast(lines: readonly string[], mood: Mood): void {
  const toast = { lines, mood, until: now() + TOAST_MS };
  setState({ box: { ...state.box, toast } });
  later(() => { if (state.box.toast === toast) setState({ box: { ...state.box, toast: null } }); }, TOAST_MS);
}

/** The box on the wall shows what the manager just did to its room. */
function noteOnBox(roomIndex: number): void {
  if (roomIndex !== BOX_ROOM || countOn(state.rooms[BOX_ROOM].pcs) > 0) return;
  setState({ box: { ...state.box, busy: null } });
  showToast(OLED_TEXT.closed, "sleep");
}

function closeSafePcs(roomIndex: number): number {
  const n = state.rooms[roomIndex].pcs.filter(isSafeToClose).length;
  setState({ rooms: mapRoomPcs(state.rooms, roomIndex, (pc) => (isSafeToClose(pc) ? offPc() : pc)) });
  return n;
}

/** Dashboard "Éteindre N PC". */
export function closeRoom(roomIndex: number): void {
  const room = state.rooms[roomIndex];
  const n = closeSafePcs(roomIndex);
  if (n === 0) return;
  addLog(`${room.name} : ${pcCount(n)} ${agree(n, "éteint", "éteints")} depuis le tableau de bord.`);
  noteOnBox(roomIndex);
  say(`C'est fait. ${pcCount(n)} ${agree(n, "éteint", "éteints")} au ${room.name}, ${approxKwh(kwhFor(n))} non gaspillés ce soir.`, "happy");
}

function shutWarnedPc(roomIndex: number, pcIndex: number): void {
  warnTimers.delete(`${roomIndex}-${pcIndex}`);
  const room = state.rooms[roomIndex];
  if (!room.pcs[pcIndex].isWarned) return;
  setState({ rooms: patchPc(state.rooms, roomIndex, pcIndex, offPc()) });
  addLog(`${room.name} : personne n'a annulé, le PC prévenu s'est éteint.`);
  say(`Le PC du ${room.name} est éteint. Personne n'a annulé.`, "happy");
}

/** Warns every logged-in idle user of a room; their PC shuts down after WARNING_MS unless they cancel. */
function warnUsers(roomIndex: number): number {
  const room = state.rooms[roomIndex];
  const until = now() + WARNING_MS;
  let rooms: readonly Room[] = state.rooms;
  let n = 0;
  room.pcs.forEach((pc, pcIndex) => {
    if (!needsWarning(pc)) return;
    n += 1;
    rooms = patchPc(rooms, roomIndex, pcIndex, { isWarned: true, warnUntil: until });
    warnTimers.set(`${roomIndex}-${pcIndex}`, setTimeout(() => shutWarnedPc(roomIndex, pcIndex), WARNING_MS));
  });
  if (n === 0) return 0;
  setState({ rooms: [...rooms] });
  addLog(`${room.name} : usager prévenu, arrêt dans 5 minutes.`);
  return n;
}

/** Dashboard "Prévenir l'utilisateur". */
export function warnRoom(roomIndex: number): void {
  if (warnUsers(roomIndex) === 0) return;
  say(`J'ai prévenu l'utilisateur du ${state.rooms[roomIndex].name}. Son PC s'éteint dans 5 minutes, sauf s'il annule.`, "look");
}

/** "Le garder allumé": the user came back, so the PC is in use again, not idle. */
export function cancelWarning(roomIndex: number, pcIndex: number): void {
  const key = `${roomIndex}-${pcIndex}`;
  clearTimeout(warnTimers.get(key));
  warnTimers.delete(key);
  const room = state.rooms[roomIndex];
  setState({ rooms: patchPc(state.rooms, roomIndex, pcIndex, { isWarned: false, warnUntil: 0, idleMin: 0 }) });
  addLog(`${room.name} : l'utilisateur a gardé son PC allumé.`);
  say(`L'utilisateur du ${room.name} travaille encore : son PC reste allumé.`, "happy");
}

/** A click on a room of the map does what that room's suggestion would do. */
export function actOnRoom(roomIndex: number): void {
  const room = state.rooms[roomIndex];
  if (room.pcs.some(isSafeToClose)) return closeRoom(roomIndex);
  if (room.pcs.some(needsWarning)) return warnRoom(roomIndex);
  if (room.pcs.some((pc) => pc.isOn && pc.job)) return say(`${room.name} fait ${room.pcs.find((pc) => pc.job)?.job}, je n'y touche pas.`, "look");
  if (room.pcs.some((pc) => pc.isOn && pc.isWarned)) return say(`L'utilisateur du ${room.name} est prévenu. J'attends sa réponse.`, "look");
  say(countOn(room.pcs) > 0 ? `${room.name} est utilisé. Rien à éteindre.` : `${room.name} est déjà éteint.`, "look");
}

/** Finale: every suggestion at once, one window after the other (FINALE_STEP_MS apart). */
export function closeSchool(): void {
  if (state.closingLeft > 0) return;
  if (countIdle(allPcs(state.rooms)) === 0) return resetDemo();
  const targets = state.rooms.flatMap((room, ri) => room.pcs.map((pc, pi) => ({ ri, pi, pc })).filter(({ pc }) => isSafeToClose(pc)));
  state.rooms.forEach((_, ri) => warnUsers(ri));
  const isAnyoneWarned = allPcs(state.rooms).some((pc) => pc.isOn && pc.isWarned);
  say(`Je ferme tout ce que personne n'utilise.${isAnyoneWarned ? " J'attends l'utilisateur encore connecté." : ""}`, "work");
  setState({ closingLeft: targets.length });
  targets.forEach(({ ri, pi }, i) => later(() => closeOne(ri, pi), FINALE_STEP_MS * (i + 1)));
}

function closeOne(roomIndex: number, pcIndex: number): void {
  // The visitor may have changed this PC from the dashboard or the box meanwhile; whoever closed it logged it.
  if (isSafeToClose(state.rooms[roomIndex].pcs[pcIndex])) {
    setState({ rooms: patchPc(state.rooms, roomIndex, pcIndex, offPc()) });
    if (!state.rooms[roomIndex].pcs.some(isSafeToClose)) {
      addLog(`${state.rooms[roomIndex].name} : salle fermée depuis le tableau de bord.`);
      noteOnBox(roomIndex);
    }
  }
  setState({ closingLeft: Math.max(0, state.closingLeft - 1) });
}

export function turnKnob(dir: 1 | -1): void {
  const box = state.box;
  setState({ box: { ...box, lastInput: now() } });
  if (box.busy) return;
  beep(TONES.detent);
  setState({ box: { ...state.box, toast: null, sel: (box.sel + dir + MENU.length) % MENU.length, steps: box.steps + dir } });
}

export function pressKnob(): void {
  const t = now();
  setState({ box: { ...state.box, lastInput: t, pressedAt: t } });
  beep(TONES.press);
  const box = state.box;
  if (box.busy) return;
  if (box.toast) return setState({ box: { ...box, toast: null } });
  const room = state.rooms[BOX_ROOM];
  if (box.sel === 1) {
    if (room.pcs.every((pc) => pc.isOn)) return showToast(OLED_TEXT.alreadyOn, "look");
    return startBusy({ label: OLED_TEXT.opening, start: t, dur: OPEN_MS, action: "open" });
  }
  const safe = room.pcs.filter(isSafeToClose).length;
  if (safe > 0) return startBusy({ label: OLED_TEXT.closing(safe), start: t, dur: CLOSE_MS, action: "close" });
  if (warnUsers(BOX_ROOM) > 0) return showToast(OLED_TEXT.warned, "look");
  showToast(OLED_TEXT.nothing, "look");
}

function startBusy(busy: NonNullable<BoxState["busy"]>): void {
  setState({ box: { ...state.box, busy } });
  later(() => finishBusy(busy), busy.dur);
}

function finishBusy(busy: NonNullable<BoxState["busy"]>): void {
  if (state.box.busy !== busy) return;
  setState({ box: { ...state.box, busy: null } });
  beep(TONES.beep);
  later(() => beep(TONES.beep), 140);   // the box's double beep
  const room = state.rooms[BOX_ROOM];
  if (busy.action === "open") {
    setState({ rooms: mapRoomPcs(state.rooms, BOX_ROOM, (pc) => (pc.isOn ? pc : freshPc())) });
    addLog(`${room.name} : salle rallumée depuis la boîte.`);
    showToast(OLED_TEXT.opened, "happy");
    return say(`Quelqu'un a rallumé le ${room.name} depuis la boîte. Bonjour !`, "happy");
  }
  const n = closeSafePcs(BOX_ROOM);
  addLog(`${room.name} : ${pcCount(n)} ${agree(n, "éteint", "éteints")} depuis la boîte.`);
  showToast(OLED_TEXT.closed, "sleep");
  say(`Quelqu'un a fermé le ${room.name} depuis la boîte : ${pcCount(n)} ${agree(n, "éteint", "éteints")}.`, "happy");
}

export function setSound(isOn: boolean): void {
  setState({ isSoundOn: isOn });
  beep(TONES.detent);
}

/** "Réinitialiser la démo" / "Recommencer la soirée": back to 22:00. Keeps the sound choice. */
export function resetDemo(): void {
  warnTimers.forEach(clearTimeout);
  warnTimers.clear();
  pendingTimers.forEach(clearTimeout);
  pendingTimers = [];
  state = freshState(state.isSoundOn);
  say("Retour à 22 h. On recommence ?", "look");
}
