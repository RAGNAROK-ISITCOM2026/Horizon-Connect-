// What the panels compute from a snapshot: pure functions, no React, so they are cheap to test and the
// same sentence is worded once for every panel.
import { pcLabel, SCHOOL, type Alert, type AlertKind, type PcState, type Settings, type Snapshot } from "@/lib/contract";
import type { Mood } from "@/lib/client/oled/mascot";
import { hourIn, isNightHour } from "@/lib/client/time";

/** Every PC id in map order (rooms in SCHOOL order): the index of a PC on the map and in the LED strip. */
export const PC_ORDER: readonly string[] = SCHOOL.flatMap((room) => room.pcIds);
export const PC_TOTAL = PC_ORDER.length;

const ROOM_OF = new Map(SCHOOL.flatMap((room) => room.pcIds.map((id) => [id, room] as const)));

/** "Labo B" for a PC id; the id itself if the contract does not know it. */
export const roomNameOf = (pcId: string): string => ROOM_OF.get(pcId)?.name ?? pcId;

/** "Labo B · PC 3". */
export const pcFullName = (pcId: string): string => `${roomNameOf(pcId)} · ${pcLabel(pcId)}`;

/** The snapshot's PCs in map order; a PC the backend has not reported yet is undefined. */
export function pcsInOrder(snapshot: Snapshot): readonly (PcState | undefined)[] {
  const byId = new Map(snapshot.pcs.map((pc) => [pc.pcId, pc]));
  return PC_ORDER.map((id) => byId.get(id));
}

/** The price in force at `at`: the last tariff whose effectiveFrom ≤ at (tariffs are oldest first). */
export function priceAt(settings: Settings, at: number): number {
  let price = settings.tariffs[0]?.microEurosPerKwh ?? 0;
  for (const tariff of settings.tariffs) if (Date.parse(tariff.effectiveFrom) <= at) price = tariff.microEurosPerKwh;
  return price;
}

export const isNightAt = (snapshot: Snapshot): boolean =>
  isNightHour(hourIn(Date.parse(snapshot.at), snapshot.settings.timezone), snapshot.settings);

/** The mascot never sulks: asleep at night when all is off, attentive when something needs a look, else awake. */
export function moodFor(snapshot: Snapshot | null): Mood {
  if (!snapshot) return "sleep";
  if (snapshot.alerts.length > 0 || !snapshot.isBrokerConnected) return "look";
  if (isNightAt(snapshot) && snapshot.totals.pcsOn === 0) return "sleep";
  if (snapshot.totals.pcsOn === 0) return "happy";
  return "awake";
}

/** The two OLED lines, ASCII uppercase and ≤ 15 characters each (the 5×7 font has no accents). */
export function oledLines(snapshot: Snapshot | null): readonly [string, string] {
  if (!snapshot) return ["CONNEXION", "..."];
  if (!snapshot.isBrokerConnected) return ["COURTIER", "INJOIGNABLE"];
  const on = snapshot.totals.pcsOn;
  const first = on === 0 ? "TOUT ETEINT" : `${on} PC ${on > 1 ? "ALLUMES" : "ALLUME"}`;
  const alerts = snapshot.alerts.length;
  if (alerts > 0) return [first, `${alerts} ${alerts > 1 ? "ALERTES" : "ALERTE"}`];
  return [first, isNightAt(snapshot) && on === 0 ? "BONNE NUIT" : "RIEN A SIGNALER"];
}

/** The same screen in plain French for screen readers. */
export function oledSpoken(snapshot: Snapshot | null): string {
  if (!snapshot) return "Connexion au serveur en cours.";
  if (!snapshot.isBrokerConnected) return "Courtier MQTT injoignable.";
  const on = snapshot.totals.pcsOn;
  const alerts = snapshot.alerts.length;
  const pcs = on === 0 ? "Tout est éteint" : `${on} PC ${on > 1 ? "allumés" : "allumé"}`;
  return `${pcs}, ${alerts === 0 ? "rien à signaler" : `${alerts} ${alerts > 1 ? "alertes" : "alerte"}`}.`;
}

export interface RoomStat {
  readonly id: string;
  readonly name: string;
  readonly on: number;
  readonly total: number;
  readonly watts: number;
  readonly maxTempC: number | null;
  readonly hottestPcId: string | null;
}

export function roomStats(snapshot: Snapshot): readonly RoomStat[] {
  const byId = new Map(snapshot.pcs.map((pc) => [pc.pcId, pc]));
  return SCHOOL.map((room) => {
    const pcs = room.pcIds.flatMap((id) => (byId.has(id) ? [byId.get(id) as PcState] : []));
    const hottest = pcs.filter((pc) => pc.isOn && pc.tempC !== null).sort((a, b) => (b.tempC ?? 0) - (a.tempC ?? 0))[0];
    return {
      id: room.id,
      name: room.name,
      on: pcs.filter((pc) => pc.isOn).length,
      total: room.pcIds.length,
      watts: pcs.reduce((sum, pc) => sum + pc.watts, 0),
      maxTempC: hottest?.tempC ?? null,
      hottestPcId: hottest?.pcId ?? null,
    };
  });
}

/** The hottest PC that is on, or null. */
export function hottestPc(pcs: readonly PcState[]): PcState | null {
  let best: PcState | null = null;
  for (const pc of pcs) if (pc.isOn && pc.tempC !== null && (best === null || pc.tempC > (best.tempC ?? -Infinity))) best = pc;
  return best;
}

/** Alerts newest first (the backend's order is not part of the contract). */
export const newestFirst = (alerts: readonly Alert[]): readonly Alert[] => [...alerts].sort((a, b) => Date.parse(b.since) - Date.parse(a.since));

export const ALERT_KIND_LABEL: Record<AlertKind, string> = {
  hot: "Température",
  cpu: "Processeur",
  night_on: "Allumé la nuit",
  stale: "Silencieux",
};
