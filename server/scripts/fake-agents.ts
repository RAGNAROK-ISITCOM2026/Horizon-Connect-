// Fake agents: publish believable telemetry for the 18 PCs of lib/contract.ts SCHOOL, until real
// agents exist. FAKE DATA ONLY. Run: bun scripts/fake-agents.ts [--history] [--speed N]
//   --history  first publish the last 24 h (one reading per PC every 3 × PUBLISH_EVERY_MS, dated in
//              the past), then go live. Start the server first: QoS 0 messages are not kept.
//   --speed N  the day pattern runs N times faster (60 = one school hour per real minute). Readings
//              are still dated with the real time; only the behaviour follows the fast clock.
// Story: labs busy during lessons, admin on all day, CDI medium, and every evening 2-4 PCs are
// forgotten on until the next school morning: what Ragnarok is there to find.

import { connectAsync, type MqttClient } from "mqtt";

import { PUBLISH_EVERY_MS, SCHOOL, telemetryTopic, type TelemetryMessage } from "@/lib/contract";
import { getEnv } from "@/lib/server/env";
import { readSettingsFile, settingsFilePath } from "@/lib/server/settings";
import { DEFAULT_SETTINGS_WITHOUT_ENV } from "@/lib/server/settings-validation";
import { DAY_MS, zonedParts } from "@/lib/server/time";

/** History step = the backend's gap cap (store.ts GAP_CAP_MS): a coarser step would be cut by it. */
const HISTORY_STEP_MS = 3 * PUBLISH_EVERY_MS;
const TEMP_TIME_CONSTANT_MS = 25_000;
const ROOM_TEMP_C = 25;

type Kind = "lab" | "cdi" | "admin";

interface Options {
  readonly speed: number;
  readonly history: boolean;
}

interface Model {
  readonly timeZone: string;
  readonly idleWatts: number;
  readonly fullLoadExtraWatts: number;
}

interface PcSim {
  readonly pcId: string;
  readonly roomId: string;
  readonly kind: Kind;
  readonly random: () => number;
  /** Sinusoid phase so PCs of one room are not in lockstep. */
  readonly phase: number;
  /** Runs a stuck job (≈35 % CPU) when forgotten at night: night watts are not all idle. */
  readonly hasStuckJob: boolean;
  tempC: number;
  wasOn: boolean;
  lastInputMs: number;
  burstTicks: number;
  burstLevel: number;
  spikeTicks: number;
  hotTicks: number;
}

// ───────── deterministic randomness ─────────
function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ───────── school calendar ─────────
interface CivilDate {
  readonly key: string;
  readonly weekday: number;
  readonly utcMidnight: number;
}

function civilDate(year: number, month: number, day: number): CivilDate {
  const date = new Date(Date.UTC(year, month - 1, day));
  return { key: date.toISOString().slice(0, 10), weekday: date.getUTCDay(), utcMidnight: date.getTime() };
}

const isSchoolDay = (date: CivilDate): boolean => date.weekday >= 1 && date.weekday <= 5;

function previousSchoolDay(date: CivilDate): CivilDate {
  let day = date;
  do {
    const d = new Date(day.utcMidnight - DAY_MS);
    day = civilDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  } while (!isSchoolDay(day));
  return day;
}

/** Local hours [on, off) of a PC on a school day, varying a little per PC and per day. */
function workingHours(pc: PcSim, date: CivilDate): { on: number; off: number } {
  const r = mulberry32(hash(`${pc.pcId}/${date.key}`));
  if (pc.kind === "admin") return { on: 7.4 + r() * 0.3, off: 17.8 + r() * 0.5 };
  if (pc.kind === "cdi") return { on: 8 + r() * 0.3, off: 17.3 + r() * 0.5 };
  return { on: 7.8 + r() * 0.4, off: 17 + r() * 0.4 };
}

const forgottenCache = new Map<string, ReadonlySet<string>>();
const FORGETTABLE = SCHOOL.filter((r) => r.id !== "administration").flatMap((r) => r.pcIds);

/** The 2-4 PCs left on after the school day `date`, until the next school morning. */
function forgottenAfter(date: CivilDate): ReadonlySet<string> {
  let set = forgottenCache.get(date.key);
  if (!set) {
    const r = mulberry32(hash(`forgotten/${date.key}`));
    const shuffled = [...FORGETTABLE].sort((a, b) => hash(a + date.key) - hash(b + date.key));
    set = new Set(shuffled.slice(0, 2 + Math.floor(r() * 3)));
    forgottenCache.set(date.key, set);
  }
  return set;
}

function presence(pc: PcSim, simMs: number, model: Model): { isOn: boolean; occupied: boolean } {
  const p = zonedParts(simMs, model.timeZone);
  const hour = p.hour + p.minute / 60;
  const today = civilDate(p.year, p.month, p.day);
  const hours = isSchoolDay(today) ? workingHours(pc, today) : null;
  if (hours && hour >= hours.on && hour < hours.off) {
    const isLabLunch = pc.kind === "lab" && hour >= 12 && hour < 13;
    return { isOn: true, occupied: !isLabLunch };
  }
  const lastSchoolDay = hours && hour >= hours.off ? today : previousSchoolDay(today);
  return { isOn: forgottenAfter(lastSchoolDay).has(pc.pcId), occupied: false };
}

// ───────── one PC, one tick ─────────
function busyCpu(pc: PcSim, simMs: number): number {
  const wave = (Math.sin(simMs / 90_000 + pc.phase) + 1) / 2;
  if (pc.kind === "admin") return 5 + pc.random() * 8;
  if (pc.kind === "cdi") return 15 + 20 * wave + pc.random() * 8;
  if (pc.burstTicks === 0 && pc.random() < 0.06) {
    pc.burstTicks = 3 + Math.floor(pc.random() * 10);
    pc.burstLevel = 60 + pc.random() * 32;
  }
  if (pc.burstTicks > 0) {
    pc.burstTicks -= 1;
    return pc.burstLevel + (pc.random() - 0.5) * 8;
  }
  return 18 + 22 * wave + pc.random() * 8;
}

/** Rare episodes, counted in ticks so they last long enough to be seen (and to raise alerts). */
function episodeCpu(pc: PcSim, cpu: number): number {
  if (pc.spikeTicks === 0 && pc.random() < 1 / 2500) pc.spikeTicks = 40 + Math.floor(pc.random() * 20);
  if (pc.hotTicks === 0 && pc.random() < 1 / 3000) pc.hotTicks = 40 + Math.floor(pc.random() * 15);
  let result = cpu;
  if (pc.hotTicks > 0) {
    pc.hotTicks -= 1;
    result = Math.max(result, 72 + pc.random() * 10);
  }
  if (pc.spikeTicks > 0) {
    pc.spikeTicks -= 1;
    result = 95 + pc.random() * 5;
  }
  return Math.min(100, Math.max(0, result));
}

function updateTemperature(pc: PcSim, cpu: number | null, dtSimMs: number): void {
  const target = cpu === null ? ROOM_TEMP_C : 33 + cpu * 0.5 + (pc.hotTicks > 0 ? 18 : 0);
  pc.tempC += (target - pc.tempC) * (1 - Math.exp(-dtSimMs / TEMP_TIME_CONSTANT_MS));
}

function step(pc: PcSim, simMs: number, dtSimMs: number, model: Model): Omit<TelemetryMessage, "at"> {
  const { isOn, occupied } = presence(pc, simMs, model);
  if (isOn && !pc.wasOn) pc.lastInputMs = simMs;
  pc.wasOn = isOn;
  if (!isOn) {
    updateTemperature(pc, null, dtSimMs);
    return { pcId: pc.pcId, roomId: pc.roomId, isOn, cpuPercent: null, tempC: null, watts: 0, idleSeconds: null };
  }
  const baseCpu = occupied ? busyCpu(pc, simMs) : pc.hasStuckJob ? 30 + pc.random() * 10 : 2 + pc.random() * 4;
  const cpu = episodeCpu(pc, baseCpu);
  updateTemperature(pc, cpu, dtSimMs);
  if (occupied && pc.random() < 0.7) pc.lastInputMs = simMs - pc.random() * 5000;
  const noise = (pc.random() - 0.5) * 3;
  return {
    pcId: pc.pcId,
    roomId: pc.roomId,
    isOn,
    cpuPercent: Math.round(cpu * 10) / 10,
    tempC: Math.round(Math.min(95, pc.tempC + (pc.random() - 0.5))),
    watts: Math.max(0, Math.round(model.idleWatts + (cpu / 100) * model.fullLoadExtraWatts + noise)),
    idleSeconds: Math.max(0, Math.round((simMs - pc.lastInputMs) / 1000)),
  };
}

// ───────── setup and publishing ─────────
function createPcs(): PcSim[] {
  return SCHOOL.flatMap((room) =>
    room.pcIds.map((pcId): PcSim => {
      const seed = hash(`ragnarok/${pcId}`);
      return {
        pcId,
        roomId: room.id,
        kind: room.id === "cdi" ? "cdi" : room.id === "administration" ? "admin" : "lab",
        random: mulberry32(seed),
        phase: (seed % 628) / 100,
        hasStuckJob: seed % 5 === 0,
        tempC: ROOM_TEMP_C,
        wasOn: false,
        lastInputMs: 0,
        burstTicks: 0,
        burstLevel: 0,
        spikeTicks: 0,
        hotTicks: 0,
      };
    }),
  );
}

function parseOptions(argv: readonly string[]): Options {
  let speed = 1;
  let history = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--") continue;
    if (arg === "--history") history = true;
    else if (arg === "--speed") speed = Number(argv[++i]);
    else throw new Error(`Unknown argument "${arg}". Usage: bun scripts/fake-agents.ts [--history] [--speed N]`);
  }
  if (!Number.isFinite(speed) || speed < 1 || speed > 3600) throw new Error("--speed must be a number from 1 to 3600.");
  return { speed, history };
}

/** Same timezone and watts model as the dashboard settings when they were saved, else the defaults. */
function loadModel(): Model {
  const env = getEnv();
  const stored = readSettingsFile(settingsFilePath(env.dataDir));
  const source = stored.kind === "ok" ? stored.settings : { timezone: env.schoolTimezone, ...DEFAULT_SETTINGS_WITHOUT_ENV };
  return { timeZone: source.timezone, idleWatts: source.idleWatts, fullLoadExtraWatts: source.fullLoadExtraWatts };
}

function publish(client: MqttClient, reading: Omit<TelemetryMessage, "at">, atMs: number): Promise<void> {
  const message: TelemetryMessage = { ...reading, at: new Date(atMs).toISOString() };
  return new Promise((resolve, reject) => {
    client.publish(telemetryTopic(message.roomId, message.pcId), JSON.stringify(message), { qos: 0 }, (error) =>
      error ? reject(error) : resolve(),
    );
  });
}

async function publishHistory(client: MqttClient, pcs: PcSim[], model: Model, untilMs: number): Promise<void> {
  const fromMs = untilMs - DAY_MS;
  console.info(`[fake-agents] publishing 24 h of history (${Math.round(DAY_MS / HISTORY_STEP_MS)} steps × ${pcs.length} PCs)…`);
  for (let t = fromMs; t < untilMs; t += HISTORY_STEP_MS) {
    await Promise.all(pcs.map((pc) => publish(client, step(pc, t, HISTORY_STEP_MS, model), t)));
  }
  console.info("[fake-agents] history done, going live");
}

function goLive(client: MqttClient, pcs: PcSim[], model: Model, speed: number): void {
  const anchorMs = Date.now();
  setInterval(() => {
    const now = Date.now();
    const simMs = anchorMs + (now - anchorMs) * speed;
    for (const pc of pcs) {
      // Fails OPEN: a reading lost while the broker is away is simply not sent (live data only).
      publish(client, step(pc, simMs, PUBLISH_EVERY_MS * speed, model), now).catch(() => undefined);
    }
  }, PUBLISH_EVERY_MS);
  console.info(`[fake-agents] live: ${pcs.length} PCs every ${PUBLISH_EVERY_MS} ms, speed ×${speed}`);
}

async function main(): Promise<void> {
  const options = parseOptions(process.argv.slice(2));
  const { mqttUrl } = getEnv();
  const model = loadModel();
  // queueQoSZero false: readings produced while disconnected are dropped, not piled up in memory.
  const client = await connectAsync(mqttUrl, { queueQoSZero: false, reconnectPeriod: 2000 });
  client.on("error", (error) => console.error(`[fake-agents] mqtt: ${error.message}`));
  const pcs = createPcs();
  if (options.history) await publishHistory(client, pcs, model, Date.now());
  goLive(client, pcs, model, options.speed);
  process.on("SIGINT", () => client.end(false, {}, () => process.exit(0)));
}

main().catch((error: Error) => {
  console.error(`[fake-agents] ${error.message}`);
  process.exit(1);
});
