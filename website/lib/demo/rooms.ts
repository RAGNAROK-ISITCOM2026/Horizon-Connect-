// The simulated evening: 18 PCs in 5 rooms at 22:00. Copied from the prototype (ragnarok-site.html,
// itself from ragnarok.html). Pure functions only, so every section computes the same numbers.
import type { Pc, PcState, Room } from "@/lib/types";

// Energy is an ESTIMATE, never a measurement: a typical idle desktop (~60 W) × the hours until 07:00.
export const IDLE_WATTS = 60;
export const HOURS_UNTIL_MORNING = 9;
/** A PC counts as idle after this many minutes without input. */
export const IDLE_AFTER_MIN = 15;
/** "5 minutes" of warning, at demo speed (5 s). */
export const WARNING_MS = 5000;
/** The live box on this page hangs in Labo B. */
export const BOX_ROOM = 1;
/** Finale: one window after the other. */
export const FINALE_STEP_MS = 420;
export const LOG_LINES = 6;
export const PC_TOTAL = 18;

export const offPc = (): Pc => ({ isOn: false, idleMin: 0, isLoggedIn: false, job: null, isWarned: false, warnUntil: 0 });
const idlePc = (idleMin: number, isLoggedIn = false): Pc => ({ ...offPc(), isOn: true, idleMin, isLoggedIn });
const busyPc = (job: string): Pc => ({ ...offPc(), isOn: true, idleMin: 200, job });
export const freshPc = (): Pc => ({ ...offPc(), isOn: true });

/** 22:00: 7 PCs on (Labo A 1 logged in, Labo B 4, CDI 1, Admin 1 backup), 6 idle. */
export function initialRooms(): Room[] {
  return [
    { id: "labo-a", name: "Labo A", oledName: "LAB A", pcs: [idlePc(40, true), offPc(), offPc(), offPc()] },
    { id: "labo-b", name: "Labo B", oledName: "LAB B", pcs: [idlePc(120), idlePc(125), idlePc(118), idlePc(130), offPc()] },
    { id: "labo-c", name: "Labo C", oledName: "LAB C", pcs: [offPc(), offPc(), offPc(), offPc()] },
    { id: "cdi", name: "CDI", oledName: "CDI", pcs: [idlePc(180), offPc(), offPc()] },
    { id: "admin", name: "Administration", oledName: "ADMIN", pcs: [busyPc("une sauvegarde"), offPc()] },
  ];
}

export const isIdle = (pc: Pc): boolean => pc.isOn && !pc.job && pc.idleMin >= IDLE_AFTER_MIN;
export const isSafeToClose = (pc: Pc): boolean => isIdle(pc) && !pc.isLoggedIn;
export const needsWarning = (pc: Pc): boolean => isIdle(pc) && pc.isLoggedIn && !pc.isWarned;

export const allPcs = (rooms: readonly Room[]): Pc[] => rooms.flatMap((room) => [...room.pcs]);
export const countOn = (pcs: readonly Pc[]): number => pcs.filter((pc) => pc.isOn).length;
export const countIdle = (pcs: readonly Pc[]): number => pcs.filter(isIdle).length;
export const countSafe = (pcs: readonly Pc[]): number => pcs.filter(isSafeToClose).length;
export const countToWarn = (pcs: readonly Pc[]): number => pcs.filter(needsWarning).length;

/** Estimated kWh wasted by morning if `idleCount` idle PCs stay on. */
export const kwhFor = (idleCount: number): number => (idleCount * IDLE_WATTS * HOURS_UNTIL_MORNING) / 1000;

export function pcState(pc: Pc): PcState {
  if (!pc.isOn) return "off";
  if (pc.job || !isIdle(pc)) return "busy";
  return pc.isWarned ? "warned" : "idle";
}

/** Energy of the PCs that were idle at 22:00 and are off now. */
export function savedKwh(rooms: readonly Room[]): number {
  const initial = allPcs(initialRooms());
  return kwhFor(allPcs(rooms).filter((pc, i) => isIdle(initial[i]) && !pc.isOn).length);
}

const STATE_KEY = (rooms: readonly Room[]): string => allPcs(rooms).map(pcState).join();
const FRESH_KEY = STATE_KEY(initialRooms());

/** Whether the visitor has changed anything since 22:00 (the hero headline follows the demo only then). */
export const hasChangedSchool = (rooms: readonly Room[]): boolean => STATE_KEY(rooms) !== FRESH_KEY;

/** A copy of `rooms` with one PC patched (immutable update for the store). */
export function patchPc(rooms: readonly Room[], roomIndex: number, pcIndex: number, patch: Partial<Pc>): Room[] {
  return rooms.map((room, ri) =>
    ri !== roomIndex ? room : { ...room, pcs: room.pcs.map((pc, pi) => (pi === pcIndex ? { ...pc, ...patch } : pc)) },
  );
}

/** A copy of `rooms` with every PC of one room mapped. */
export function mapRoomPcs(rooms: readonly Room[], roomIndex: number, fn: (pc: Pc) => Pc): Room[] {
  return rooms.map((room, ri) => (ri !== roomIndex ? room : { ...room, pcs: room.pcs.map(fn) }));
}
