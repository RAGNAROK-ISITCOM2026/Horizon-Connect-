// The only module that talks to the MQTT broker (CLAUDE.md §4 D). One client per process, kept on
// globalThis so Next.js dev hot reload, and the separate instrumentation/route bundles, never open a
// second connection. mqtt.js reconnects by itself; isBrokerConnected() follows its events.

import { connect, type MqttClient } from "mqtt";

import { TELEMETRY_TOPIC_FILTER } from "@/lib/contract";
import { getEnv } from "@/lib/server/env";
import { getServerState } from "@/lib/server/state";
import { parseTelemetry } from "@/lib/server/telemetry-validation";

const RECONNECT_EVERY_MS = 2000;
/** A telemetry message is ~200 bytes; anything far larger is not one and is not parsed. */
const MAX_PAYLOAD_BYTES = 4096;
/** Dropped messages are logged at most once per this period, with a count: never a log flood. */
const DROP_LOG_EVERY_MS = 10_000;

interface SubscriberState {
  readonly client: MqttClient;
  isConnected: boolean;
  droppedSinceLog: number;
  lastDropLogMs: number;
  lastError: string;
  lastErrorLogMs: number;
}

const KEY = Symbol.for("ragnarok.mqtt.subscriber");
type GlobalWithSubscriber = typeof globalThis & { [KEY]?: SubscriberState };

function countDrop(state: SubscriberState, reason: string, topic: string): void {
  state.droppedSinceLog += 1;
  const now = Date.now();
  if (now - state.lastDropLogMs < DROP_LOG_EVERY_MS) return;
  // Topic and reason only: payloads are not logged.
  console.warn(`[mqtt] dropped ${state.droppedSinceLog} message(s) since last report; latest: ${reason} (${topic})`);
  state.droppedSinceLog = 0;
  state.lastDropLogMs = now;
}

/** The same error repeats on every reconnect attempt while the broker is down: log it once per period. */
function logError(state: SubscriberState, message: string): void {
  const now = Date.now();
  if (message === state.lastError && now - state.lastErrorLogMs < DROP_LOG_EVERY_MS * 3) return;
  console.error(`[mqtt] ${message}`);
  state.lastError = message;
  state.lastErrorLogMs = now;
}

function handleMessage(state: SubscriberState, topic: string, payload: Buffer): void {
  if (payload.length > MAX_PAYLOAD_BYTES) return countDrop(state, "payload too large", topic);
  const parsed = parseTelemetry(topic, payload.toString("utf8"), Date.now());
  if (!parsed.ok) return countDrop(state, parsed.reason, topic);
  const { store, settings } = getServerState();
  const outcome = store.ingest(parsed.value, settings.get());
  if (outcome !== "accepted") countDrop(state, outcome.replaceAll("_", " "), topic);
}

function wireEvents(state: SubscriberState): void {
  const { client } = state;
  client.on("connect", () => {
    state.isConnected = true;
    state.lastError = "";
    console.info(`[mqtt] connected, subscribing to ${TELEMETRY_TOPIC_FILTER}`);
    client.subscribe(TELEMETRY_TOPIC_FILTER, { qos: 0 }, (error) => {
      // Fails OPEN: the connection stays up and the next reconnect subscribes again.
      if (error) console.error(`[mqtt] subscribe failed: ${error.message}`);
    });
  });
  client.on("close", () => {
    if (state.isConnected) console.warn(`[mqtt] connection lost, retrying every ${RECONNECT_EVERY_MS} ms`);
    state.isConnected = false;
  });
  // Fails OPEN: an error never stops the server; mqtt.js keeps reconnecting and the dashboard shows
  // "broker unreachable" through isBrokerConnected().
  client.on("error", (error) => logError(state, error.message));
  client.on("message", (topic, payload) => {
    try {
      handleMessage(state, topic, payload);
    } catch (error) {
      // Fails OPEN for the stream: one bad message is dropped and counted, the next ones still count.
      countDrop(state, `internal error: ${(error as Error).message}`, topic);
    }
  });
}

/** Idempotent: connects once per process. Throws at boot when the environment is invalid. */
export function startSubscriber(): void {
  const holder = globalThis as GlobalWithSubscriber;
  if (holder[KEY]) return;
  const { mqttUrl } = getEnv();
  getServerState();
  const client = connect(mqttUrl, {
    clientId: `ragnarok-server-${process.pid}-${Math.random().toString(16).slice(2, 8)}`,
    clean: true,
    reconnectPeriod: RECONNECT_EVERY_MS,
    connectTimeout: 10_000,
  });
  const state: SubscriberState = {
    client,
    isConnected: false,
    droppedSinceLog: 0,
    lastDropLogMs: 0,
    lastError: "",
    lastErrorLogMs: 0,
  };
  holder[KEY] = state;
  wireEvents(state);
}

export function isBrokerConnected(): boolean {
  return (globalThis as GlobalWithSubscriber)[KEY]?.isConnected ?? false;
}
